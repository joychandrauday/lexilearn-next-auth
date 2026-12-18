import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDb } from '@/lib/db';
import { DailyData } from '@/lib/models/DailyData';
import {
  apiError,
  apiOk,
  checkIdempotency,
  isDryRun,
  isValidDateStr,
  parseJsonWithLimit,
  parsePagination,
  recordAuditLog,
  requireAdminApi,
  zodErrorResponse,
} from '@/lib/admin/api-guard';

export const runtime = 'nodejs';

const Daily10QuestionSchema = z
  .object({
    question: z.string().trim().min(5),
    options: z.array(z.string().trim().min(1)).length(4, 'Each question must have 4 options'),
    correctAnswer: z.string().trim().min(1),
    explanation: z.string().trim().min(3),
    subject: z.string().trim().optional(),
    label: z.enum(['py', 'practice']),
    source: z.string().trim().optional(),
    exam: z.string().trim().optional(),
    year: z.number().int().min(1971).max(2030).optional(),
  })
  .strict()
  .superRefine((q, ctx) => {
    if (!q.options.includes(q.correctAnswer)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['correctAnswer'],
        message: 'correctAnswer must match one of the 4 options',
      });
    }
    if (q.label === 'py' && (!q.source || !q.exam || !q.year)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['source'],
        message: 'PY-tagged questions require source, exam, and year',
      });
    }
  });

const Daily10UpsertSchema = z
  .object({
    date: z.string().refine(isValidDateStr, 'date must be YYYY-MM-DD'),
    title: z.string().trim().min(3).optional(),
    status: z.enum(['draft', 'published']).default('draft'),
    questions: z
      .array(Daily10QuestionSchema)
      .length(10, 'Daily-10 set must contain exactly 10 questions'),
  })
  .strict();

const Daily10PatchSchema = z
  .object({
    date: z.string().refine(isValidDateStr, 'date must be YYYY-MM-DD'),
    status: z.enum(['draft', 'published', 'deleted']),
  })
  .strict();

export async function GET(req: NextRequest) {
  const auth = requireAdminApi(req, 'read');
  if ('response' in auth) return auth.response;

  const sp = new URL(req.url).searchParams;
  const date = (sp.get('date') || '').trim();
  await connectDb();

  if (date) {
    if (!isValidDateStr(date)) return apiError('date must be YYYY-MM-DD', 400);
    const doc = await DailyData.findOne({ date, type: 'daily10', status: { $ne: 'deleted' } }).lean();
    if (!doc) return apiError('Not found', 404);
    return apiOk(doc);
  }

  const { page, limit, skip } = parsePagination(req, 20, 100);
  const filter = { type: 'daily10', status: { $ne: 'deleted' } };
  const [total, items] = await Promise.all([
    DailyData.countDocuments(filter),
    DailyData.find(filter).sort({ date: -1 }).skip(skip).limit(limit).lean(),
  ]);

  return apiOk({
    items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const auth = requireAdminApi(req, 'daily-write');
  if ('response' in auth) return auth.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);
  const validation = Daily10UpsertSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  if (!dryRun) {
    const idem = await checkIdempotency(req, '/api/admin/daily-10', parsedBody.payloadHash);
    if (idem.replayedResponse) return idem.replayedResponse;
  }

  if (dryRun) {
    return apiOk({ dryRun: true, date: d.date, status: d.status, questionCount: d.questions.length });
  }

  await connectDb();
  const saved = await DailyData.findOneAndUpdate(
    { date: d.date, type: 'daily10' },
    {
      $set: {
        status: 'active',
        payload: {
          title: d.title || `Daily 10 — ${d.date}`,
          publishStatus: d.status,
          questions: d.questions,
          updatedAt: new Date().toISOString(),
        },
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();

  const snap = { id: String(saved._id), date: d.date, publishStatus: d.status };
  await recordAuditLog({
    ctx: auth.ctx,
    method: 'POST',
    endpoint: '/api/admin/daily-10',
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
  const auth = requireAdminApi(req, 'daily-write');
  if ('response' in auth) return auth.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);
  const validation = Daily10PatchSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  if (dryRun) return apiOk({ dryRun: true, date: d.date, status: d.status });

  await connectDb();
  const update =
    d.status === 'deleted'
      ? { $set: { status: 'deleted' } }
      : { $set: { status: 'active', 'payload.publishStatus': d.status } };

  const updated = await DailyData.findOneAndUpdate(
    { date: d.date, type: 'daily10' },
    update,
    { new: true }
  ).lean();
  if (!updated) return apiError('Daily-10 set not found for date', 404);

  await recordAuditLog({
    ctx: auth.ctx,
    method: 'PATCH',
    endpoint: '/api/admin/daily-10',
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: String(updated._id),
    startedAt,
  });

  return apiOk(updated);
}
