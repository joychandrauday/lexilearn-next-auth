import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDb } from '@/lib/db';
import TopicNote from '@/lib/models/TopicNote';
import TestSet from '@/lib/models/TestSet';
import {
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

export const runtime = 'nodejs';

const TopicNoteUpsertSchema = z
  .object({
    topicKey: z.string().trim().min(1),
    categorySlug: z.string().trim().nullable().optional(),
    noteBn: z.string().trim().min(5, 'noteBn is required'),
    tricks: z.array(z.string().trim()).default([]),
    traps: z.array(z.string().trim()).default([]),
    linkedResources: z
      .array(
        z
          .object({
            labelBn: z.string().trim().min(1),
            url: z.string().trim().refine(isValidHttpUrl, 'Valid resource URL required'),
          })
          .strict()
      )
      .default([]),
    status: z.enum(['draft', 'published']).default('draft'),
  })
  .strict();

const TopicNotePatchSchema = z
  .object({
    topicKey: z.string().trim().min(1),
    categorySlug: z.string().trim().nullable().optional(),
    status: z.enum(['draft', 'published']).optional(),
    noteBn: z.string().trim().min(5).optional(),
    tricks: z.array(z.string().trim()).optional(),
    traps: z.array(z.string().trim()).optional(),
  })
  .strict();

export async function GET(req: NextRequest) {
  const auth = requireAdminApi(req, 'read');
  if ('response' in auth) return auth.response;

  const sp = new URL(req.url).searchParams;
  const kind = sp.get('type') || 'notes';
  const { page, limit, skip } = parsePagination(req, 50, 200);

  await connectDb();

  if (kind === 'mocks') {
    const [total, items] = await Promise.all([
      TestSet.countDocuments({}),
      TestSet.find({})
        .select('slug level categorySlug trackSlug subjectKey topicKey durationMinutes negativeMark setNumber titleBn')
        .sort({ level: 1, setNumber: 1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);
    return apiOk({
      items,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  }

  const status = sp.get('status');
  const topicKey = sp.get('topicKey');
  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (topicKey) filter.topicKey = topicKey;

  const [total, items] = await Promise.all([
    TopicNote.countDocuments(filter),
    TopicNote.find(filter).sort({ topicKey: 1, updatedAt: -1 }).skip(skip).limit(limit).lean(),
  ]);

  return apiOk({
    items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const auth = requireAdminApi(req, 'content-write');
  if ('response' in auth) return auth.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);
  const validation = TopicNoteUpsertSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  if (!dryRun) {
    const idem = await checkIdempotency(req, '/api/admin/notes', parsedBody.payloadHash);
    if (idem.replayedResponse) return idem.replayedResponse;
  }

  if (dryRun) {
    return apiOk({ dryRun: true, topicKey: d.topicKey, status: d.status });
  }

  await connectDb();
  const saved = await TopicNote.findOneAndUpdate(
    { topicKey: d.topicKey, categorySlug: d.categorySlug ?? null },
    {
      $set: {
        noteBn: d.noteBn,
        tricks: d.tricks,
        traps: d.traps,
        linkedResources: d.linkedResources,
        status: d.status,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
  ).lean();

  const snap = { id: String(saved._id), topicKey: d.topicKey, status: saved.status };
  await recordAuditLog({
    ctx: auth.ctx,
    method: 'POST',
    endpoint: '/api/admin/notes',
    idempotencyKey: req.headers.get('idempotency-key') || undefined,
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: snap.id,
    responseSnapshot: snap,
    startedAt,
  });

  if (d.status === 'published') {
    await pingIndexNow(['/prepare', `/prepare/${d.categorySlug || 'bcs'}`]);
  }

  return apiOk(saved);
}

export async function PATCH(req: NextRequest) {
  const startedAt = Date.now();
  const auth = requireAdminApi(req, 'content-write');
  if ('response' in auth) return auth.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);
  const validation = TopicNotePatchSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  if (dryRun) return apiOk({ dryRun: true, topicKey: d.topicKey });

  await connectDb();
  const patch: Record<string, unknown> = {};
  if (d.status) patch.status = d.status;
  if (d.noteBn) patch.noteBn = d.noteBn;
  if (d.tricks) patch.tricks = d.tricks;
  if (d.traps) patch.traps = d.traps;

  const updated = await TopicNote.findOneAndUpdate(
    { topicKey: d.topicKey, categorySlug: d.categorySlug ?? null },
    { $set: patch },
    { new: true }
  ).lean();
  if (!updated) return apiError('TopicNote not found', 404);

  await recordAuditLog({
    ctx: auth.ctx,
    method: 'PATCH',
    endpoint: '/api/admin/notes',
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: String(updated._id),
    startedAt,
  });

  if (updated.status === 'published') {
    await pingIndexNow(['/prepare', `/prepare/${updated.categorySlug || 'bcs'}`]);
  }

  return apiOk(updated);
}
