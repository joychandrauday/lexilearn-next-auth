import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDb } from '@/lib/db';
import WeeklyWrittenPrompt, { DEFAULT_WEEKLY_RUBRIC } from '@/lib/models/WeeklyWrittenPrompt';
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
import { dhakaSaturdayWeekRange } from '@/lib/date-dhaka';

export const runtime = 'nodejs';

const RubricItemSchema = z
  .object({
    id: z.string().trim().min(1),
    labelBn: z.string().trim().min(2),
    maxScore: z.number().int().min(1).max(20),
  })
  .strict();

const WeeklyPromptPostSchema = z
  .object({
    weekKey: z.string().refine(isValidDateStr, 'weekKey must be YYYY-MM-DD').optional(),
    title: z.string().trim().min(3).max(200),
    promptBn: z.string().trim().min(10),
    examTrack: z.string().trim().min(2).max(50).default('bb-ad'),
    durationMinutes: z.number().int().min(5).max(120).default(30),
    wordTarget: z.number().int().min(50).max(2000).default(200),
    modelAnswer: z.string().trim().min(20),
    rubricItems: z.array(RubricItemSchema).min(2).max(10).optional(),
    status: z.enum(['draft', 'published']).default('published'),
  })
  .strict();

const WeeklyPromptPatchSchema = z
  .object({
    weekKey: z.string().refine(isValidDateStr, 'weekKey must be YYYY-MM-DD'),
    title: z.string().trim().min(3).max(200).optional(),
    promptBn: z.string().trim().min(10).optional(),
    durationMinutes: z.number().int().min(5).max(120).optional(),
    modelAnswer: z.string().trim().min(20).optional(),
    status: z.enum(['draft', 'published']).optional(),
  })
  .strict();

export async function GET(req: NextRequest) {
  const authRes = await authorizeAdmin(req, 'read');
  if ('response' in authRes) return authRes.response;

  await connectDb();
  const sp = new URL(req.url).searchParams;
  const weekKey = (sp.get('weekKey') || '').trim();

  if (weekKey) {
    if (!isValidDateStr(weekKey)) return apiError('weekKey must be YYYY-MM-DD', 400);
    const doc = await WeeklyWrittenPrompt.findOne({ weekKey }).lean();
    if (!doc) return apiError('Not found', 404);
    return apiOk(doc);
  }

  const { page, limit, skip } = parsePagination(req, 20, 100);
  const [total, items] = await Promise.all([
    WeeklyWrittenPrompt.countDocuments({}),
    WeeklyWrittenPrompt.find({}).sort({ weekKey: -1 }).skip(skip).limit(limit).lean(),
  ]);

  return apiOk({
    items,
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
  const validation = WeeklyPromptPostSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  const weekKey = d.weekKey || dhakaSaturdayWeekRange().weekKey;

  if (!dryRun) {
    const idem = await checkIdempotency(req, '/api/admin/weekly-written', parsedBody.payloadHash);
    if (idem.replayedResponse) return idem.replayedResponse;
  }

  if (dryRun) {
    return apiOk({ dryRun: true, weekKey, title: d.title, status: d.status });
  }

  await connectDb();
  const saved = await WeeklyWrittenPrompt.findOneAndUpdate(
    { weekKey },
    {
      $set: {
        title: d.title,
        promptBn: d.promptBn,
        examTrack: d.examTrack,
        durationMinutes: d.durationMinutes,
        wordTarget: d.wordTarget,
        modelAnswer: d.modelAnswer,
        rubricItems: d.rubricItems || DEFAULT_WEEKLY_RUBRIC,
        status: d.status,
        createdBy: authRes.ctx.actor,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();

  const snap = { id: String(saved._id), weekKey: saved.weekKey, status: saved.status };
  await recordAuditLog({
    ctx: authRes.ctx,
    method: 'POST',
    endpoint: '/api/admin/weekly-written',
    idempotencyKey: req.headers.get('idempotency-key') || undefined,
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: snap.id,
    responseSnapshot: snap,
    startedAt,
  });

  return apiOk(saved);
}

export async function PATCH(req: NextRequest) {
  const startedAt = Date.now();
  const authRes = await authorizeAdmin(req, 'daily-write');
  if ('response' in authRes) return authRes.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const validation = WeeklyPromptPatchSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  await connectDb();
  const patch: Record<string, unknown> = {};
  if (d.title !== undefined) patch.title = d.title;
  if (d.promptBn !== undefined) patch.promptBn = d.promptBn;
  if (d.durationMinutes !== undefined) patch.durationMinutes = d.durationMinutes;
  if (d.modelAnswer !== undefined) patch.modelAnswer = d.modelAnswer;
  if (d.status !== undefined) patch.status = d.status;

  const updated = await WeeklyWrittenPrompt.findOneAndUpdate(
    { weekKey: d.weekKey },
    { $set: patch },
    { new: true }
  ).lean();
  if (!updated) return apiError('Weekly written prompt not found', 404);

  await recordAuditLog({
    ctx: authRes.ctx,
    method: 'PATCH',
    endpoint: '/api/admin/weekly-written',
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: String(updated._id),
    startedAt,
  });

  return apiOk(updated);
}
