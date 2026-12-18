import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDb } from '@/lib/db';
import FeedPost from '@/lib/models/FeedPost';
import {
  apiError,
  apiOk,
  checkIdempotency,
  isDryRun,
  parseJsonWithLimit,
  parsePagination,
  recordAuditLog,
  requireAdminApi,
  zodErrorResponse,
} from '@/lib/admin/api-guard';

export const runtime = 'nodejs';

const McqDataSchema = z
  .object({
    question: z.string().trim().min(5),
    options: z.array(z.string().trim().min(1)).length(4, 'MCQ must have exactly 4 non-empty options'),
    correctAnswer: z.string().trim().min(1),
    explanation: z.string().trim().min(5, 'MCQ explanation is required'),
  })
  .strict()
  .superRefine((d, ctx) => {
    if (!d.options.includes(d.correctAnswer)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['correctAnswer'],
        message: 'correctAnswer must match one of the 4 options',
      });
    }
  });

const VocabDataSchema = z
  .object({
    word: z.string().trim().min(1),
    meaning: z.string().trim().min(1),
    bangla: z.string().trim().optional(),
    mnemonic: z.string().trim().optional(),
    partOfSpeech: z.string().trim().optional(),
    exampleSentence: z.string().trim().min(3, 'exampleSentence is required'),
    examTags: z.array(z.string().trim()).optional(),
  })
  .strict();

const FeedPostCreateSchema = z
  .object({
    title: z.string().trim().min(3),
    content: z.string().trim().default(''),
    type: z.enum(['micro_lesson', 'vocab_card', 'exam_mcq', 'daily_editorial']),
    category: z.enum(['bcs', 'bank', 'primary', 'ntrca', 'general']).default('bcs'),
    difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
    tags: z.array(z.string().trim()).default([]),
    status: z.enum(['pending', 'approved']).default('pending'),
    mcqData: McqDataSchema.optional(),
    vocabData: VocabDataSchema.optional(),
  })
  .strict()
  .superRefine((d, ctx) => {
    if (d.type === 'exam_mcq' && !d.mcqData) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['mcqData'],
        message: 'mcqData is required for exam_mcq',
      });
    }
    if (d.type === 'vocab_card' && !d.vocabData) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['vocabData'],
        message: 'vocabData is required for vocab_card',
      });
    }
  });

const FeedPostPatchSchema = z
  .object({
    id: z.string().trim().min(1),
    status: z.enum(['pending', 'approved', 'rejected']).optional(),
    rejectionReason: z.string().trim().optional(),
    title: z.string().trim().min(3).optional(),
    content: z.string().trim().optional(),
    mcqData: McqDataSchema.optional(),
    vocabData: VocabDataSchema.optional(),
  })
  .strict();

export async function GET(req: NextRequest) {
  const auth = requireAdminApi(req, 'read');
  if ('response' in auth) return auth.response;

  const sp = new URL(req.url).searchParams;
  const status = sp.get('status');
  const type = sp.get('type');
  const { page, limit, skip } = parsePagination(req, 25, 100);

  const filter: Record<string, unknown> = {};
  if (status) filter.status = status;
  if (type) filter.type = type;

  await connectDb();
  const [total, items] = await Promise.all([
    FeedPost.countDocuments(filter),
    FeedPost.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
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
  const validation = FeedPostCreateSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  if (!dryRun) {
    const idem = await checkIdempotency(req, '/api/admin/feed', parsedBody.payloadHash);
    if (idem.replayedResponse) return idem.replayedResponse;
  }

  if (dryRun) {
    return apiOk({ dryRun: true, type: d.type, status: d.status });
  }

  await connectDb();
  const created = await FeedPost.create({
    title: d.title,
    content: d.content,
    type: d.type,
    category: d.category,
    difficulty: d.difficulty,
    tags: d.tags,
    status: d.status,
    mcqData: d.mcqData,
    vocabData: d.vocabData,
    author: {
      name: 'OwlPrep মেন্টর',
      email: 'editorial@growwithowl.com',
      role: 'lexibot',
    },
    // Engagement fields are never writable via API
    likes: 0,
    likedBy: [],
    bookmarks: 0,
    bookmarkedBy: [],
    viewsCount: 0,
  });

  const snap = { id: String(created._id), status: created.status, type: created.type };
  await recordAuditLog({
    ctx: auth.ctx,
    method: 'POST',
    endpoint: '/api/admin/feed',
    idempotencyKey: req.headers.get('idempotency-key') || undefined,
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 201,
    ok: true,
    recordId: snap.id,
    responseSnapshot: snap,
    startedAt,
  });

  return apiOk(created, 201);
}

export async function PATCH(req: NextRequest) {
  const startedAt = Date.now();
  const auth = requireAdminApi(req, 'content-write');
  if ('response' in auth) return auth.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);
  const validation = FeedPostPatchSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  if (dryRun) {
    return apiOk({ dryRun: true, id: d.id });
  }

  await connectDb();
  const patch: Record<string, unknown> = {};
  if (d.status) patch.status = d.status;
  if (d.rejectionReason !== undefined) patch.rejectionReason = d.rejectionReason;
  if (d.title) patch.title = d.title;
  if (d.content !== undefined) patch.content = d.content;
  if (d.mcqData) patch.mcqData = d.mcqData;
  if (d.vocabData) patch.vocabData = d.vocabData;

  const updated = await FeedPost.findByIdAndUpdate(d.id, { $set: patch }, { new: true }).lean();
  if (!updated) return apiError('FeedPost not found', 404);

  await recordAuditLog({
    ctx: auth.ctx,
    method: 'PATCH',
    endpoint: '/api/admin/feed',
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: d.id,
    startedAt,
  });

  return apiOk(updated);
}
