import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDb } from '@/lib/db';
import EditorialQuiz from '@/lib/models/EditorialQuiz';
import {
  apiError,
  apiOk,
  authorizeAdmin,
  checkIdempotency,
  isDryRun,
  isValidDateStr,
  isValidHttpUrl,
  parseJsonWithLimit,
  parsePagination,
  recordAuditLog,
  zodErrorResponse,
} from '@/lib/admin/api-guard';
import {
  buildEditorialPagePostData,
  defaultEditorialUnlockAt,
  syncEditorialQuizToPostLog,
} from '@/lib/editorial-quiz';

export const runtime = 'nodejs';

const EditorialQuestionSchema = z
  .object({
    id: z.string().trim().min(1).optional(),
    question: z.string().trim().min(5, 'Question must be at least 5 chars'),
    options: z.array(z.string().trim().min(1)).length(4, 'Each question must have 4 options'),
    correctIndex: z.number().int().min(0).max(3),
    explanation: z.string().trim().min(3, 'Explanation is required'),
    sourceStat: z.string().trim().max(240).optional(),
  })
  .strict();

const EditorialQuizUpsertSchema = z
  .object({
    date: z.string().refine(isValidDateStr, 'date must be YYYY-MM-DD (Asia/Dhaka)'),
    title: z.string().trim().min(3).max(160).optional(),
    sourceTitle: z.string().trim().max(240).optional(),
    sourceName: z.string().trim().max(100).optional(),
    sourceUrl: z
      .string()
      .trim()
      .refine((u) => !u || isValidHttpUrl(u), 'sourceUrl must be valid http(s) URL')
      .optional(),
    unlockAt: z
      .string()
      .refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid unlockAt ISO date')
      .optional(),
    status: z.enum(['draft', 'published']).default('published'),
    questions: z
      .array(EditorialQuestionSchema)
      .length(5, 'Editorial quiz must contain exactly 5 questions'),
  })
  .strict();

const EditorialQuizPatchSchema = z
  .object({
    date: z.string().refine(isValidDateStr, 'date must be YYYY-MM-DD'),
    status: z.enum(['draft', 'published']).optional(),
    unlockAt: z
      .string()
      .refine((s) => !Number.isNaN(Date.parse(s)), 'Invalid unlockAt ISO date')
      .optional(),
  })
  .strict();

export async function GET(req: NextRequest) {
  const authRes = await authorizeAdmin(req, 'read');
  if ('response' in authRes) return authRes.response;

  await connectDb();
  const sp = new URL(req.url).searchParams;
  const date = (sp.get('date') || '').trim();

  if (date) {
    if (!isValidDateStr(date)) return apiError('date must be YYYY-MM-DD', 400);
    const doc = await EditorialQuiz.findOne({ date }).lean();
    if (!doc) return apiError('Not found', 404);
    return apiOk({
      quiz: doc,
      pagePost: buildEditorialPagePostData(doc as any),
    });
  }

  const { page, limit, skip } = parsePagination(req, 20, 100);
  const [total, items] = await Promise.all([
    EditorialQuiz.countDocuments({}),
    EditorialQuiz.find({}).sort({ date: -1 }).skip(skip).limit(limit).lean(),
  ]);

  return apiOk({
    items: (items as any[]).map((q) => ({
      ...q,
      pagePost: buildEditorialPagePostData(q),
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
  const validation = EditorialQuizUpsertSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  if (!dryRun) {
    const idem = await checkIdempotency(req, '/api/admin/editorial-quiz', parsedBody.payloadHash);
    if (idem.replayedResponse) return idem.replayedResponse;
  }

  const unlockAt = d.unlockAt ? new Date(d.unlockAt) : defaultEditorialUnlockAt(d.date);
  const title = d.title || `সম্পাদকীয় সংখ্যা কুইজ — ${d.date}`;
  const questions = d.questions.map((q, idx) => ({
    id: q.id || `eq-${d.date}-${idx + 1}`,
    question: q.question,
    options: q.options,
    correctIndex: q.correctIndex,
    explanation: q.explanation,
    sourceStat: q.sourceStat || '',
  }));

  if (dryRun) {
    const preview = buildEditorialPagePostData({
      date: d.date,
      title,
      sourceTitle: d.sourceTitle || '',
      sourceName: d.sourceName || '',
      unlockAt,
    });
    return apiOk({ dryRun: true, date: d.date, questionCount: 5, pagePost: preview });
  }

  await connectDb();
  const saved = await EditorialQuiz.findOneAndUpdate(
    { date: d.date },
    {
      $set: {
        title,
        sourceTitle: d.sourceTitle || '',
        sourceName: d.sourceName || '',
        sourceUrl: d.sourceUrl || '',
        unlockAt,
        questions,
        status: d.status,
        createdBy: authRes.ctx.actor,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  const pagePost =
    saved.status === 'published'
      ? await syncEditorialQuizToPostLog(saved)
      : buildEditorialPagePostData(saved);

  const snap = { id: String(saved._id), date: saved.date, status: saved.status };
  await recordAuditLog({
    ctx: authRes.ctx,
    method: 'POST',
    endpoint: '/api/admin/editorial-quiz',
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
    quiz: saved.toObject(),
    pagePost,
  });
}

export async function PATCH(req: NextRequest) {
  const startedAt = Date.now();
  const authRes = await authorizeAdmin(req, 'daily-write');
  if ('response' in authRes) return authRes.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const validation = EditorialQuizPatchSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  await connectDb();
  const patch: Record<string, unknown> = {};
  if (d.status) patch.status = d.status;
  if (d.unlockAt) patch.unlockAt = new Date(d.unlockAt);

  const updated = await EditorialQuiz.findOneAndUpdate(
    { date: d.date },
    { $set: patch },
    { new: true }
  );
  if (!updated) return apiError('Editorial quiz not found for date', 404);

  const pagePost =
    updated.status === 'published'
      ? await syncEditorialQuizToPostLog(updated)
      : buildEditorialPagePostData(updated);

  await recordAuditLog({
    ctx: authRes.ctx,
    method: 'PATCH',
    endpoint: '/api/admin/editorial-quiz',
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: String(updated._id),
    startedAt,
  });

  return apiOk({ quiz: updated.toObject(), pagePost });
}
