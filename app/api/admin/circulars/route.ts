import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDb } from '@/lib/db';
import Circular from '@/lib/models/Circular';
import { auth as sessionAuth } from '@/lib/auth';
import { isAdminIdentity } from '@/lib/config/admin';
import {
  AdminAuthContext,
  AdminScope,
  apiError,
  apiOk,
  checkIdempotency,
  isDryRun,
  isValidHttpUrl,
  parseJsonWithLimit,
  parsePagination,
  recordAuditLog,
  requireAdminApi,
  zodErrorResponse,
} from '@/lib/admin/api-guard';
import { pingIndexNow } from '@/lib/seo/indexnow';
import { closeExpiredCirculars } from '@/lib/circulars';
import { notifyCircularStatusUpdate, type CircularAlertEventKind } from '@/lib/circular-alerts';

export const runtime = 'nodejs';

const CircularUpsertSchema = z
  .object({
    org: z.string().trim().min(1, 'org is required'),
    post: z.string().trim().min(1, 'post is required'),
    noticeNo: z.string().trim().min(1, 'noticeNo is required'),
    vacancies: z.number().int().min(0),
    applyStart: z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid applyStart date'),
    applyEnd: z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid applyEnd date'),
    sourceUrl: z.string().trim().refine(isValidHttpUrl, 'Valid sourceUrl is required'),
    lastCheckedAt: z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid lastCheckedAt date'),
    titleBn: z.string().trim().optional(),
    sourceName: z.string().trim().optional(),
    category: z.enum(['bcs', 'bank', 'primary', 'ntrca', 'other']).optional(),
    examDate: z
      .string()
      .refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid examDate')
      .nullable()
      .optional(),
    status: z.enum(['open', 'closed', 'result', 'exam', 'admit']).optional(),
    noteBn: z.string().trim().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (data.examDate && !data.sourceUrl) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['examDate'],
        message: 'examDate cannot be set without sourceUrl',
      });
    }
  });

const CircularPatchSchema = z
  .object({
    id: z.string().trim().optional(),
    org: z.string().trim().optional(),
    noticeNo: z.string().trim().optional(),
    status: z.enum(['open', 'closed', 'result', 'exam', 'admit']).optional(),
    deadline: z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid deadline').nullable().optional(),
    applyEnd: z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid applyEnd').nullable().optional(),
    examDate: z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid examDate').nullable().optional(),
    sourceUrl: z.string().trim().refine(isValidHttpUrl, 'Valid sourceUrl required').optional(),
    lastCheckedAt: z.string().refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid lastCheckedAt'),
    noteBn: z.string().trim().optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    if (!data.id && !(data.org && data.noticeNo)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['id'],
        message: 'Provide either id or (org + noticeNo)',
      });
    }
  });

async function authorizeOrSession(
  req: NextRequest,
  scope: AdminScope
): Promise<{ ctx: AdminAuthContext; isKeyAuth: boolean } | { response: NextResponse }> {
  if (req.headers.has('x-owlprep-key')) {
    const keyRes = requireAdminApi(req, scope);
    if ('response' in keyRes) return keyRes;
    return { ctx: keyRes.ctx, isKeyAuth: true };
  }
  const session = await sessionAuth().catch(() => null);
  if (!session?.user?.email) {
    return { response: apiError('Unauthorized', 401) };
  }
  if (!isAdminIdentity(session.user.email, session.user.role)) {
    return { response: apiError('Forbidden: admin only', 403) };
  }
  return {
    ctx: {
      actor: session?.user?.email || 'session-admin',
      scopes: ['read', 'daily-write', 'content-write', 'admin'],
      keyType: 'admin',
    },
    isKeyAuth: false,
  };
}

export async function GET(req: NextRequest) {
  const auth = await authorizeOrSession(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  // Same lazy status maintenance as the public /circulars page, so the admin
  // list can never disagree with what visitors see.
  await closeExpiredCirculars();
  const sp = new URL(req.url).searchParams;
  const status = sp.get('status');
  const category = sp.get('category');

  const { page, limit, skip } = parsePagination(req, 50, 200);

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (category) filter.category = category;

  const publicFilter: Record<string, unknown> = { status: { $in: ['open', 'exam'] } };
  if (category) publicFilter.category = category;

  const [total, circulars, publicVisible, statusRows] = await Promise.all([
    Circular.countDocuments(filter),
    Circular.find(filter).sort({ deadline: 1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    Circular.countDocuments(publicFilter),
    Circular.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);

  const statusCounts: Record<string, number> = {};
  for (const row of statusRows as any[]) statusCounts[String(row._id)] = row.n;

  return apiOk(
    {
      items: circulars,
      publicVisible,
      statusCounts,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    },
    200,
    { success: true, circulars, publicVisible, statusCounts }
  );
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const auth = await authorizeOrSession(req, 'daily-write');
  if ('response' in auth) return auth.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);
  const raw = parsedBody.body as Record<string, any>;

  // Support legacy UI payload from /admin/circulars when session-authenticated
  if (!auth.isKeyAuth && raw && typeof raw.titleBn === 'string' && !raw.noticeNo) {
    await connectDb();
    const doc = {
      titleBn: String(raw.titleBn || '').trim(),
      organisation: String(raw.organisation || '').trim(),
      category: raw.category || 'other',
      posts: String(raw.posts || '').trim(),
      deadline: raw.deadline ? new Date(raw.deadline) : null,
      examDate: raw.examDate ? new Date(raw.examDate) : null,
      sourceUrl: String(raw.sourceUrl || '').trim(),
      sourceName: String(raw.sourceName || '').trim(),
      lastCheckedAt: new Date(raw.lastCheckedAt),
      status: raw.status || 'open',
      noteBn: String(raw.noteBn || '').trim(),
    };
    const saved = raw._id
      ? await Circular.findByIdAndUpdate(raw._id, { $set: doc }, { new: true })
      : await Circular.create(doc);
    await pingIndexNow(['/circulars', `/circulars/${String(saved._id)}`]);

  return apiOk(saved, 200, { success: true, circular: saved });
  }

  const validation = CircularUpsertSchema.safeParse(raw);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  if (!dryRun) {
    const idem = await checkIdempotency(req, '/api/admin/circulars', parsedBody.payloadHash);
    if (idem.replayedResponse) return idem.replayedResponse;
  }

  if (dryRun) {
    return apiOk({ dryRun: true, org: d.org, noticeNo: d.noticeNo });
  }

  await connectDb();
  const updateDoc = {
    org: d.org,
    noticeNo: d.noticeNo,
    post: d.post,
    vacancies: d.vacancies,
    applyStart: new Date(d.applyStart),
    applyEnd: new Date(d.applyEnd),
    titleBn: d.titleBn || `${d.org} — ${d.post}`,
    organisation: d.org,
    posts: `${d.post} (${d.vacancies} পদ)`,
    deadline: new Date(d.applyEnd),
    examDate: d.examDate ? new Date(d.examDate) : null,
    sourceUrl: d.sourceUrl,
    sourceName: d.sourceName || d.org,
    lastCheckedAt: new Date(d.lastCheckedAt),
    category: d.category || 'other',
    status: d.status || 'open',
    noteBn: d.noteBn || '',
  };

  const saved = await Circular.findOneAndUpdate(
    { org: d.org, noticeNo: d.noticeNo },
    { $set: updateDoc },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
  ).lean();

  const snap = { id: String(saved._id), org: d.org, noticeNo: d.noticeNo, status: saved.status };
  await recordAuditLog({
    ctx: auth.ctx,
    method: 'POST',
    endpoint: '/api/admin/circulars',
    idempotencyKey: req.headers.get('idempotency-key') || undefined,
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: snap.id,
    responseSnapshot: snap,
    startedAt,
  });

  await pingIndexNow(['/circulars', `/circulars/${String(saved._id)}`]);

  return apiOk(saved, 200, { success: true, circular: saved });
}

export async function PATCH(req: NextRequest) {
  const startedAt = Date.now();
  const auth = await authorizeOrSession(req, 'daily-write');
  if ('response' in auth) return auth.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);
  const validation = CircularPatchSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  if (dryRun) {
    return apiOk({ dryRun: true, validated: true });
  }

  await connectDb();
  const query = d.id ? { _id: d.id } : { org: d.org, noticeNo: d.noticeNo };
  const existing = await Circular.findOne(query).lean();
  if (!existing) return apiError('Circular not found', 404);

  if (d.examDate && !d.sourceUrl && !existing.sourceUrl) {
    return apiError('examDate requires sourceUrl', 400);
  }

  const patch: Record<string, unknown> = { lastCheckedAt: new Date(d.lastCheckedAt) };
  if (d.status) patch.status = d.status;
  if (d.deadline !== undefined) patch.deadline = d.deadline ? new Date(d.deadline) : null;
  if (d.applyEnd !== undefined) {
    patch.applyEnd = d.applyEnd ? new Date(d.applyEnd) : null;
    patch.deadline = patch.applyEnd;
  }
  if (d.examDate !== undefined) patch.examDate = d.examDate ? new Date(d.examDate) : null;
  if (d.sourceUrl) patch.sourceUrl = d.sourceUrl;
  if (d.noteBn !== undefined) patch.noteBn = d.noteBn;

  const updated = await Circular.findOneAndUpdate(query, { $set: patch }, { new: true }).lean();

  let alertsNotified = 0;
  if (updated) {
    let eventKind: CircularAlertEventKind | null = null;
    if (d.status && d.status !== existing.status) {
      if (d.status === 'result') eventKind = 'result';
      else if (d.status === 'admit') eventKind = 'admit';
      else if (d.status === 'exam') eventKind = 'exam';
    } else if (d.examDate !== undefined) {
      eventKind = 'exam';
    } else if (d.deadline !== undefined || d.applyEnd !== undefined) {
      eventKind = 'deadline';
    }
    if (eventKind) {
      const alertRes = await notifyCircularStatusUpdate(updated, eventKind).catch(() => ({
        notified: 0,
      }));
      alertsNotified = alertRes.notified;
    }
  }

  await recordAuditLog({
    ctx: auth.ctx,
    method: 'PATCH',
    endpoint: '/api/admin/circulars',
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: String(updated?._id || ''),
    responseSnapshot: { alertsNotified },
    startedAt,
  });

  return apiOk({ ...(updated as any), alertsNotified });
}

export async function DELETE(req: NextRequest) {
  const startedAt = Date.now();
  const sp = new URL(req.url).searchParams;
  const hard = sp.get('hard') === '1';
  const auth = await authorizeOrSession(req, hard ? 'admin' : 'daily-write');
  if ('response' in auth) return auth.response;

  const id = sp.get('id');
  if (!id) return apiError('id required', 400);

  await connectDb();
  if (hard) {
    const deleted = await Circular.findByIdAndDelete(id);
    if (!deleted) return apiError('Not found', 404);
    await recordAuditLog({
      ctx: auth.ctx,
      method: 'DELETE',
      endpoint: '/api/admin/circulars',
      dryRun: false,
      statusCode: 200,
      ok: true,
      recordId: id,
      startedAt,
    });
    return apiOk({ id, hardDeleted: true }, 200, { success: true, deleted: true });
  }

  const closed = await Circular.findByIdAndUpdate(id, { $set: { status: 'closed' } }, { new: true }).lean();
  if (!closed) return apiError('Not found', 404);
  await recordAuditLog({
    ctx: auth.ctx,
    method: 'DELETE',
    endpoint: '/api/admin/circulars',
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: id,
    startedAt,
  });
  return apiOk({ id, status: 'closed' }, 200, { success: true, deleted: true });
}
