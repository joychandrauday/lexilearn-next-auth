import { createHash } from 'crypto';
import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDb } from '@/lib/db';
import QuestionBankItem from '@/lib/models/QuestionBank';
import {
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

export const runtime = 'nodejs';

const QuestionImportItemSchema = z
  .object({
    sourceId: z.string().trim().min(2).optional(),
    question: z.string().trim().min(5),
    options: z.array(z.string().trim().min(1)).length(4, '4 options required'),
    correctAnswer: z.string().trim().min(1),
    explanation: z.string().trim().min(3),
    explanationBn: z.string().trim().optional(),
    subject: z.enum([
      'english',
      'bangla',
      'bangladesh',
      'international',
      'math',
      'science_it',
      'general',
      'banking',
    ]),
    topic: z.string().trim().min(1),
    category: z.enum(['bcs', 'primary', 'ntrca', 'psc-noncadre', 'bank']).nullable().optional(),
    isPractice: z.boolean().default(false),
    exam: z.string().trim().optional(),
    year: z.number().int().min(1971).max(2030).nullable().optional(),
    sourceName: z.string().trim().optional(),
    sourceUrl: z.string().trim().optional(),
    difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
    isPublished: z.boolean().default(true),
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
    if (!q.isPractice) {
      if (!q.exam || !q.year || !q.sourceName || !q.sourceUrl || !isValidHttpUrl(q.sourceUrl)) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['exam'],
          message: 'PY questions require exam, year, sourceName, and valid sourceUrl',
        });
      }
    } else if (q.exam || q.year) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['isPractice'],
        message: 'Practice questions must not carry exam or year PY tags',
      });
    }
  });

const BatchImportSchema = z
  .object({
    items: z.array(QuestionImportItemSchema).min(1).max(200),
  })
  .strict();

function computeQuestionHash(question: string, options: string[]): string {
  const norm = `${question.trim().toLowerCase()}||${options.map((o) => o.trim().toLowerCase()).join('|')}`;
  return createHash('sha256').update(norm).digest('hex').slice(0, 16);
}

export async function GET(req: NextRequest) {
  const auth = requireAdminApi(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  const sp = new URL(req.url).searchParams;
  const listMode = sp.get('list') === '1';

  const baseFilter = { isPublished: true, cancelled: { $ne: true }, stale: { $ne: true } };

  const [totalPublished, bySubjectAgg, byCategoryAgg] = await Promise.all([
    QuestionBankItem.countDocuments(baseFilter),
    QuestionBankItem.aggregate([
      { $match: baseFilter },
      { $group: { _id: '$subject', count: { $sum: 1 } } },
    ]),
    QuestionBankItem.aggregate([
      { $match: baseFilter },
      { $group: { _id: '$category', count: { $sum: 1 } } },
    ]),
  ]);

  const bySubject: Record<string, number> = {};
  for (const row of bySubjectAgg) bySubject[String(row._id || 'unknown')] = row.count;

  const byTrack: Record<string, number> = {};
  for (const row of byCategoryAgg) byTrack[String(row._id || 'unassigned')] = row.count;

  if (!listMode) {
    return apiOk({ totalPublished, bySubject, byTrack });
  }

  const { page, limit, skip } = parsePagination(req, 25, 100);
  const subject = sp.get('subject');
  const filter: Record<string, unknown> = { ...baseFilter };
  if (subject) filter.subject = subject;

  const [total, items] = await Promise.all([
    QuestionBankItem.countDocuments(filter),
    QuestionBankItem.find(filter)
      .select('sourceId question options correctAnswer subject topic category exam year isPractice isPublished')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
  ]);

  return apiOk({
    totalPublished,
    bySubject,
    byTrack,
    items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const auth = requireAdminApi(req, 'content-write');
  if ('response' in auth) return auth.response;

  const parsedBody = await parseJsonWithLimit(req, 2 * 1024 * 1024);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);
  const validation = BatchImportSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const { items } = validation.data;
  if (!dryRun) {
    const idem = await checkIdempotency(req, '/api/admin/question-bank', parsedBody.payloadHash);
    if (idem.replayedResponse) return idem.replayedResponse;
  }

  if (dryRun) {
    return apiOk({ dryRun: true, validatedCount: items.length });
  }

  await connectDb();
  let inserted = 0;
  let updated = 0;

  for (const item of items) {
    const sourceId = item.sourceId || `api-${computeQuestionHash(item.question, item.options)}`;
    const answerIndex = item.options.indexOf(item.correctAnswer);
    const res = await QuestionBankItem.updateOne(
      { sourceId },
      {
        $set: {
          sourceId,
          question: item.question,
          options: item.options,
          correctAnswer: item.correctAnswer,
          answerIndex,
          explanation: item.explanation,
          explanationBn: item.explanationBn || item.explanation,
          subject: item.subject,
          topic: item.topic,
          category: item.category ?? null,
          isPractice: item.isPractice,
          exam: item.isPractice ? '' : item.exam || '',
          year: item.isPractice ? null : item.year ?? null,
          sourceName: item.sourceName || '',
          sourceUrl: item.sourceUrl || '',
          verified: item.isPractice ? 'unverified' : 'cross-checked',
          reviewStatus: item.isPublished ? 'published' : 'draft',
          isPublished: item.isPublished,
          difficulty: item.difficulty,
        },
      },
      { upsert: true }
    );
    if (res.upsertedCount > 0) inserted++;
    else if (res.modifiedCount > 0) updated++;
  }

  const snap = { received: items.length, inserted, updated };
  await recordAuditLog({
    ctx: auth.ctx,
    method: 'POST',
    endpoint: '/api/admin/question-bank',
    idempotencyKey: req.headers.get('idempotency-key') || undefined,
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    responseSnapshot: snap,
    startedAt,
  });

  return apiOk(snap);
}
