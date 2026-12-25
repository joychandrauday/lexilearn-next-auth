import { NextRequest } from 'next/server';
import { z } from 'zod';
import mongoose from 'mongoose';
import { connectDb } from '@/lib/db';
import LiveMock from '@/lib/models/LiveMock';
import LiveMockAttempt from '@/lib/models/LiveMockAttempt';
import {
  apiError,
  apiOk,
  authorizeAdmin,
  checkIdempotency,
  isDryRun,
  isValidDateStr,
  parseJsonWithLimit,
  parsePagination,
  recordAuditLog,
  zodErrorResponse,
} from '@/lib/admin/api-guard';
import {
  buildLiveAnnouncementData,
  isValidTimeStr,
  parseDhakaSchedule,
  pickVerifiedLiveQuestions,
  resolveTrackLabelBn,
  syncAnnouncementToPostLog,
  validateLiveQuestionIds,
} from '@/lib/live-mock';

export const runtime = 'nodejs';

const CreateLiveMockSchema = z
  .object({
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9-]{3,80}$/, 'slug must be lowercase alphanumeric/dashes')
      .optional(),
    title: z.string().trim().min(3, 'title must be at least 3 chars').max(140),
    examTrack: z.string().trim().min(2).max(40),
    scheduledDate: z.string().refine(isValidDateStr, 'scheduledDate must be YYYY-MM-DD (Asia/Dhaka)'),
    scheduledTime: z.string().refine(isValidTimeStr, 'scheduledTime must be HH:mm (24h Asia/Dhaka)'),
    durationMinutes: z.number().int().min(5).max(180).default(20),
    negativeMark: z.number().min(0).max(1).default(0.25),
    questionIds: z.array(z.string().trim().min(1)).length(20).optional(),
    autoPick: z.boolean().default(true),
    status: z.enum(['draft', 'published']).default('published'),
    announcementTextBn: z.string().trim().max(1500).optional(),
  })
  .strict();

const PatchLiveMockSchema = z
  .object({
    id: z.string().trim().optional(),
    slug: z.string().trim().optional(),
    title: z.string().trim().min(3).max(140).optional(),
    scheduledDate: z.string().refine(isValidDateStr, 'scheduledDate must be YYYY-MM-DD').optional(),
    scheduledTime: z.string().refine(isValidTimeStr, 'scheduledTime must be HH:mm').optional(),
    durationMinutes: z.number().int().min(5).max(180).optional(),
    negativeMark: z.number().min(0).max(1).optional(),
    status: z.enum(['draft', 'published', 'cancelled']).optional(),
    announcementTextBn: z.string().trim().max(1500).optional(),
  })
  .strict()
  .refine((d) => Boolean(d.id || d.slug), {
    message: 'id or slug is required',
  });

export async function GET(req: NextRequest) {
  const authRes = await authorizeAdmin(req, 'read');
  if ('response' in authRes) return authRes.response;

  await connectDb();
  const sp = new URL(req.url).searchParams;
  const id = (sp.get('id') || '').trim();
  const slug = (sp.get('slug') || '').trim();

  if (id || slug) {
    const query = id && mongoose.isValidObjectId(id) ? { _id: id } : { slug };
    const doc = await LiveMock.findOne(query).lean();
    if (!doc) return apiError('Live mock not found', 404);
    const [joinedCount, submittedCount] = await Promise.all([
      LiveMockAttempt.countDocuments({ mockId: doc._id }),
      LiveMockAttempt.countDocuments({ mockId: doc._id, status: 'submitted' }),
    ]);
    return apiOk({
      mock: doc,
      stats: { joinedCount, submittedCount },
      announcement: buildLiveAnnouncementData(doc as any),
    });
  }

  const { page, limit, skip } = parsePagination(req, 20, 100);
  const status = (sp.get('status') || '').trim();
  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;

  const [total, items] = await Promise.all([
    LiveMock.countDocuments(filter),
    LiveMock.find(filter).sort({ startsAt: -1 }).skip(skip).limit(limit).lean(),
  ]);

  return apiOk({
    items: (items as any[]).map((m) => ({
      ...m,
      trackLabelBn: resolveTrackLabelBn(m.examTrack),
      announcement: buildLiveAnnouncementData(m),
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const authRes = await authorizeAdmin(req, 'daily-write');
  if ('response' in authRes) return authRes.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);
  const validation = CreateLiveMockSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  if (!dryRun) {
    const idem = await checkIdempotency(req, '/api/admin/live-mocks', parsedBody.payloadHash);
    if (idem.replayedResponse) return idem.replayedResponse;
  }

  const { startsAt, endsAt } = parseDhakaSchedule(
    d.scheduledDate,
    d.scheduledTime,
    d.durationMinutes
  );
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime())) {
    return apiError('Invalid Asia/Dhaka date or time', 400);
  }

  const slug =
    d.slug ||
    `live-${d.scheduledDate}-${d.examTrack.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${d.scheduledTime.replace(':', '')}`;

  let questionIds: string[] = [];
  try {
    if (d.questionIds) {
      const check = await validateLiveQuestionIds(d.questionIds);
      if (!check.ok) return apiError(check.error || 'Invalid questionIds', 400);
      questionIds = d.questionIds;
    } else if (d.autoPick) {
      questionIds = await pickVerifiedLiveQuestions(d.examTrack, `${slug}:${d.scheduledDate}`, 20);
    } else {
      return apiError('questionIds (20) or autoPick: true is required', 400);
    }
  } catch (err: any) {
    return apiError(err?.message || 'Failed to select 20 verified questions', 400);
  }

  const announcementPreview = buildLiveAnnouncementData({
    slug,
    title: d.title,
    examTrack: d.examTrack,
    scheduledDate: d.scheduledDate,
    scheduledTime: d.scheduledTime,
    durationMinutes: d.durationMinutes,
    negativeMark: d.negativeMark,
    questionIds,
  });

  if (dryRun) {
    const snap = {
      dryRun: true,
      slug,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      questionCount: questionIds.length,
      announcement: announcementPreview,
    };
    await recordAuditLog({
      ctx: authRes.ctx,
      method: 'POST',
      endpoint: '/api/admin/live-mocks',
      payloadHash: parsedBody.payloadHash,
      dryRun: true,
      statusCode: 200,
      ok: true,
      responseSnapshot: snap,
      startedAt,
    });
    return apiOk(snap);
  }

  await connectDb();
  const saved = await LiveMock.findOneAndUpdate(
    { slug },
    {
      $set: {
        title: d.title,
        examTrack: d.examTrack,
        scheduledDate: d.scheduledDate,
        scheduledTime: d.scheduledTime,
        startsAt,
        endsAt,
        durationMinutes: d.durationMinutes,
        negativeMark: d.negativeMark,
        questionIds,
        status: d.status,
        announcementTextBn: d.announcementTextBn || announcementPreview.bodyBn,
        createdBy: authRes.ctx.actor,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  let postLogAnnouncement = announcementPreview;
  if (saved.status === 'published') {
    postLogAnnouncement = await syncAnnouncementToPostLog(saved);
  }

  const snap = {
    id: String(saved._id),
    slug: saved.slug,
    status: saved.status,
    startsAt: saved.startsAt.toISOString(),
    endsAt: saved.endsAt.toISOString(),
  };

  await recordAuditLog({
    ctx: authRes.ctx,
    method: 'POST',
    endpoint: '/api/admin/live-mocks',
    idempotencyKey: req.headers.get('idempotency-key') || undefined,
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: snap.id,
    responseSnapshot: snap,
    startedAt,
  });

  return apiOk({
    mock: saved.toObject(),
    announcement: postLogAnnouncement,
  });
}

export async function PATCH(req: NextRequest) {
  const startedAt = Date.now();
  const authRes = await authorizeAdmin(req, 'daily-write');
  if ('response' in authRes) return authRes.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);
  const validation = PatchLiveMockSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  await connectDb();
  const query = d.id && mongoose.isValidObjectId(d.id) ? { _id: d.id } : { slug: d.slug };
  const existing = await LiveMock.findOne(query);
  if (!existing) return apiError('Live mock not found', 404);

  const nextDate = d.scheduledDate || existing.scheduledDate;
  const nextTime = d.scheduledTime || existing.scheduledTime;
  const nextDur = d.durationMinutes ?? existing.durationMinutes;
  const { startsAt, endsAt } = parseDhakaSchedule(nextDate, nextTime, nextDur);

  if (dryRun) {
    return apiOk({
      dryRun: true,
      slug: existing.slug,
      status: d.status || existing.status,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
    });
  }

  if (d.title !== undefined) existing.title = d.title;
  if (d.scheduledDate !== undefined) existing.scheduledDate = d.scheduledDate;
  if (d.scheduledTime !== undefined) existing.scheduledTime = d.scheduledTime;
  if (d.durationMinutes !== undefined) existing.durationMinutes = d.durationMinutes;
  if (d.negativeMark !== undefined) existing.negativeMark = d.negativeMark;
  if (d.status !== undefined) existing.status = d.status;
  if (d.announcementTextBn !== undefined) existing.announcementTextBn = d.announcementTextBn;
  existing.startsAt = startsAt;
  existing.endsAt = endsAt;
  await existing.save();

  const announcement =
    existing.status === 'published'
      ? await syncAnnouncementToPostLog(existing)
      : buildLiveAnnouncementData(existing);

  await recordAuditLog({
    ctx: authRes.ctx,
    method: 'PATCH',
    endpoint: '/api/admin/live-mocks',
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: String(existing._id),
    startedAt,
  });

  return apiOk({ mock: existing.toObject(), announcement });
}

export async function DELETE(req: NextRequest) {
  const startedAt = Date.now();
  const sp = new URL(req.url).searchParams;
  const hard = sp.get('hard') === '1';
  const authRes = await authorizeAdmin(req, hard ? 'admin' : 'daily-write');
  if ('response' in authRes) return authRes.response;

  const id = (sp.get('id') || '').trim();
  const slug = (sp.get('slug') || '').trim();
  if (!id && !slug) return apiError('id or slug query parameter is required', 400);

  await connectDb();
  const query = id && mongoose.isValidObjectId(id) ? { _id: id } : { slug };

  if (hard) {
    const deleted = await LiveMock.findOneAndDelete(query).lean();
    if (!deleted) return apiError('Live mock not found', 404);
    await LiveMockAttempt.deleteMany({ mockId: deleted._id });
    const snap = { id: String(deleted._id), hardDeleted: true };
    await recordAuditLog({
      ctx: authRes.ctx,
      method: 'DELETE',
      endpoint: '/api/admin/live-mocks',
      dryRun: false,
      statusCode: 200,
      ok: true,
      recordId: snap.id,
      responseSnapshot: snap,
      startedAt,
    });
    return apiOk(snap);
  }

  const updated = await LiveMock.findOneAndUpdate(
    query,
    { $set: { status: 'cancelled' } },
    { new: true }
  ).lean();
  if (!updated) return apiError('Live mock not found', 404);

  const snap = { id: String(updated._id), status: 'cancelled' };
  await recordAuditLog({
    ctx: authRes.ctx,
    method: 'DELETE',
    endpoint: '/api/admin/live-mocks',
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: snap.id,
    responseSnapshot: snap,
    startedAt,
  });
  return apiOk(snap);
}
