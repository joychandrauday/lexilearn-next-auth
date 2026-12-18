import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDb } from '@/lib/db';
import ExamTrick from '@/lib/models/ExamTrick';
import MathFormulaVault from '@/lib/models/MathFormulaVault';
import {
  formatLatexToPlainMath,
  hasBalancedDelimiters,
  hasStrayLatexCommands,
} from '@/lib/math/format-math';
import {
  buildTrickNormalizedKey,
  getDhakaDateStr,
  validateHookNotSpoiledByExample,
  validateTrickFormulaAndPlain,
} from '@/lib/exam-tricks/helpers';
import { invalidateExamTricksCache } from '@/app/api/exam-tricks/route';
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

// --- Legacy MathFormulaVault schemas (preserved for backward compatibility) ---
const FormulaItemSchema = z
  .object({
    name: z.string().trim().min(2),
    latex: z
      .string()
      .trim()
      .min(1)
      .refine(hasBalancedDelimiters, 'Formula has unbalanced parentheses or braces'),
    explanation: z.string().trim().min(3),
    shortcutHack: z.string().trim().optional(),
    sampleApplication: z.string().trim().optional(),
  })
  .strict();

const VaultUpsertSchema = z
  .object({
    stream: z.enum(['bank', 'bcs', 'primary_ntrca']),
    category: z.string().trim().min(1),
    topic: z.string().trim().min(1),
    title: z.string().trim().min(2),
    titleBn: z.string().trim().optional(),
    formulas: z.array(FormulaItemSchema).min(1),
    cheatSheetSummary: z.array(z.string().trim()).default([]),
  })
  .strict();

const VaultPatchSchema = z
  .object({
    stream: z.enum(['bank', 'bcs', 'primary_ntrca']),
    topic: z.string().trim().min(1),
    title: z.string().trim().min(2).optional(),
    titleBn: z.string().trim().optional(),
    formulas: z.array(FormulaItemSchema).min(1).optional(),
    cheatSheetSummary: z.array(z.string().trim()).optional(),
  })
  .strict();

// --- New ExamTrick schemas ---
const ExamTagSchema = z
  .object({
    exam: z.string().trim().min(2),
    year: z.string().trim().optional(),
    source: z.string().trim().optional(),
  })
  .strict();

const ExamTrickUpsertSchema = z
  .object({
    id: z.string().trim().min(3).max(80).regex(/^[a-z0-9-]+$/, 'id must be lowercase alphanumeric with hyphens'),
    titleBn: z.string().trim().min(3),
    titleEn: z.string().trim().min(3),
    subject: z.enum(['math', 'english', 'bangla', 'gk', 'banking']),
    examTags: z.array(ExamTagSchema).default([]),
    practice: z.boolean().optional(),
    latex: z
      .string()
      .trim()
      .min(1)
      .refine(hasBalancedDelimiters, 'Formula has unbalanced parentheses or braces'),
    plain: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || hasBalancedDelimiters(v), 'Plain formula has unbalanced parentheses or braces')
      .refine((v) => !v || !hasStrayLatexCommands(v), 'Plain formula must not contain raw LaTeX commands'),
    whenToUse: z.string().trim().min(5),
    example: z
      .object({
        question: z.string().trim().min(5),
        solution: z.string().trim().min(3),
      })
      .strict(),
    trap: z.string().trim().min(5),
    hookQuestion: z.string().trim().min(5).optional(),
    options: z.array(z.string().trim().min(1)).min(2).max(4).optional(),
    correctIndex: z.number().int().min(0).max(3).optional(),
    whyLine: z.string().trim().min(5).optional(),
    trapLine: z.string().trim().min(5).optional(),
    repeatVerified: z.boolean().default(false),
    redirectUrl: z.string().trim().default('/prepare'),
    status: z.enum(['draft', 'published', 'archived']).default('draft'),
    publishDate: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'publishDate must be YYYY-MM-DD')
      .optional(),
    source: z.string().trim().default('Muse Daily API'),
  })
  .strict()
  .refine(
    (d) => !d.options || (typeof d.correctIndex === 'number' && d.correctIndex < d.options.length),
    { message: 'correctIndex must be a valid index within options', path: ['correctIndex'] }
  )
  .refine(
    (d) => validateHookNotSpoiledByExample(d.example, d.hookQuestion).ok,
    { message: 'hookQuestion must use different numbers/context than example (cannot spoil answer)', path: ['hookQuestion'] }
  );

const ExamTrickPatchSchema = z
  .object({
    id: z.string().trim().min(3),
    titleBn: z.string().trim().min(3).optional(),
    titleEn: z.string().trim().min(3).optional(),
    subject: z.enum(['math', 'english', 'bangla', 'gk', 'banking']).optional(),
    examTags: z.array(ExamTagSchema).optional(),
    practice: z.boolean().optional(),
    latex: z
      .string()
      .trim()
      .min(1)
      .refine(hasBalancedDelimiters, 'Formula has unbalanced parentheses or braces')
      .optional(),
    plain: z
      .string()
      .trim()
      .optional()
      .refine((v) => !v || hasBalancedDelimiters(v), 'Plain formula has unbalanced parentheses or braces')
      .refine((v) => !v || !hasStrayLatexCommands(v), 'Plain formula must not contain raw LaTeX commands'),
    whenToUse: z.string().trim().min(5).optional(),
    example: z
      .object({
        question: z.string().trim().min(5),
        solution: z.string().trim().min(3),
      })
      .strict()
      .optional(),
    trap: z.string().trim().min(5).optional(),
    hookQuestion: z.string().trim().min(5).optional(),
    options: z.array(z.string().trim().min(1)).min(2).max(4).optional(),
    correctIndex: z.number().int().min(0).max(3).optional(),
    whyLine: z.string().trim().min(5).optional(),
    trapLine: z.string().trim().min(5).optional(),
    repeatVerified: z.boolean().optional(),
    redirectUrl: z.string().trim().optional(),
    status: z.enum(['draft', 'published', 'archived']).optional(),
    publishDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    source: z.string().trim().optional(),
  })
  .strict()
  .refine(
    (d) => !d.options || (typeof d.correctIndex === 'number' && d.correctIndex < d.options.length),
    { message: 'correctIndex must be a valid index within options', path: ['correctIndex'] }
  )
  .refine(
    (d) => validateHookNotSpoiledByExample(d.example, d.hookQuestion).ok,
    { message: 'hookQuestion must use different numbers/context than example (cannot spoil answer)', path: ['hookQuestion'] }
  );

function isLegacyVaultPayload(body: unknown): boolean {
  return Boolean(body && typeof body === 'object' && ('stream' in body || 'formulas' in body));
}

export async function GET(req: NextRequest) {
  const auth = requireAdminApi(req, 'read');
  if ('response' in auth) return auth.response;

  const sp = new URL(req.url).searchParams;
  const kind = sp.get('kind') || 'tricks';
  const { page, limit, skip } = parsePagination(req, 25, 100);

  await connectDb();

  if (kind === 'vault') {
    const stream = sp.get('stream');
    const filter: Record<string, unknown> = {};
    if (stream) filter.stream = stream;
    const [total, items] = await Promise.all([
      MathFormulaVault.countDocuments(filter),
      MathFormulaVault.find(filter).sort({ stream: 1, topic: 1 }).skip(skip).limit(limit).lean(),
    ]);
    return apiOk({
      kind: 'vault',
      items,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  }

  const subject = sp.get('subject');
  const status = sp.get('status');
  const id = sp.get('id');
  const filter: Record<string, unknown> = {};
  if (subject) filter.subject = subject;
  if (status) filter.status = status;
  if (id) filter.id = id;

  const [total, items] = await Promise.all([
    ExamTrick.countDocuments(filter),
    ExamTrick.find(filter).sort({ publishDate: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
  ]);

  return apiOk({
    kind: 'tricks',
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

  if (isLegacyVaultPayload(parsedBody.body)) {
    const validation = VaultUpsertSchema.safeParse(parsedBody.body);
    if (!validation.success) return zodErrorResponse(validation.error, 400);

    const d = validation.data;
    const normalizedFormulas = d.formulas.map((f) => ({
      ...f,
      latex: formatLatexToPlainMath(f.latex),
    }));

    if (!dryRun) {
      const idem = await checkIdempotency(req, '/api/admin/exam-tricks', parsedBody.payloadHash);
      if (idem.replayedResponse) return idem.replayedResponse;
    }

    if (dryRun) {
      return apiOk({ dryRun: true, kind: 'vault', stream: d.stream, topic: d.topic, formulas: normalizedFormulas });
    }

    await connectDb();
    const saved = await MathFormulaVault.findOneAndUpdate(
      { stream: d.stream, topic: d.topic },
      {
        $set: {
          category: d.category,
          title: d.title,
          titleBn: d.titleBn || '',
          formulas: normalizedFormulas,
          cheatSheetSummary: d.cheatSheetSummary,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
    ).lean();

    const snap = { id: String(saved._id), stream: d.stream, topic: d.topic };
    await recordAuditLog({
      ctx: auth.ctx,
      method: 'POST',
      endpoint: '/api/admin/exam-tricks',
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

  // New ExamTrick write path
  const validation = ExamTrickUpsertSchema.safeParse(parsedBody.body);
  if (!validation.success) return zodErrorResponse(validation.error, 400);

  const d = validation.data;
  const formulaCheck = validateTrickFormulaAndPlain(d.latex, d.plain);
  if ('error' in formulaCheck) {
    return apiError(formulaCheck.error, 400);
  }

  const normalizedKey = buildTrickNormalizedKey(d.titleEn, formulaCheck.latex);
  const publishDate = d.publishDate || getDhakaDateStr();
  const practice = d.examTags.length === 0 ? true : Boolean(d.practice);

  if (!dryRun) {
    const idem = await checkIdempotency(req, '/api/admin/exam-tricks', parsedBody.payloadHash);
    if (idem.replayedResponse) return idem.replayedResponse;
  }

  if (dryRun) {
    return apiOk({
      dryRun: true,
      kind: 'tricks',
      id: d.id,
      normalizedKey,
      plain: formulaCheck.plain,
      status: d.status,
      publishDate,
    });
  }

  await connectDb();

  // Duplicate detection by normalized formula + title against OTHER trick IDs
  const duplicate = await ExamTrick.findOne({
    normalizedKey,
    id: { $ne: d.id },
    status: { $ne: 'archived' },
  })
    .select({ id: 1, titleBn: 1 })
    .lean();

  if (duplicate) {
    return apiError(
      `Duplicate formula+title detected (matches existing trick "${duplicate.id}")`,
      409
    );
  }

  const saved = await ExamTrick.findOneAndUpdate(
    { id: d.id },
    {
      $set: {
        titleBn: d.titleBn,
        titleEn: d.titleEn,
        subject: d.subject,
        examTags: d.examTags,
        practice,
        latex: formulaCheck.latex,
        plain: formulaCheck.plain,
        whenToUse: d.whenToUse,
        example: d.example,
        trap: d.trap,
        ...(d.hookQuestion !== undefined ? { hookQuestion: d.hookQuestion } : {}),
        ...(d.options !== undefined ? { options: d.options } : {}),
        ...(d.correctIndex !== undefined ? { correctIndex: d.correctIndex } : {}),
        ...(d.whyLine !== undefined ? { whyLine: d.whyLine } : {}),
        ...(d.trapLine !== undefined ? { trapLine: d.trapLine } : {}),
        repeatVerified: d.repeatVerified,
        redirectUrl: d.redirectUrl,
        status: d.status,
        publishDate,
        source: d.source,
        normalizedKey,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
  ).lean();

  invalidateExamTricksCache();

  await recordAuditLog({
    ctx: auth.ctx,
    method: 'POST',
    endpoint: '/api/admin/exam-tricks',
    idempotencyKey: req.headers.get('idempotency-key') || undefined,
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: saved.id,
    responseSnapshot: { id: saved.id, status: saved.status, publishDate: saved.publishDate },
    startedAt,
  });

  return apiOk(saved);
}

export async function PATCH(req: NextRequest) {
  const startedAt = Date.now();
  const auth = requireAdminApi(req, 'content-write');
  if ('response' in auth) return auth.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);

  if (isLegacyVaultPayload(parsedBody.body)) {
    const validation = VaultPatchSchema.safeParse(parsedBody.body);
    if (!validation.success) return zodErrorResponse(validation.error, 400);

    const d = validation.data;
    if (dryRun) return apiOk({ dryRun: true, kind: 'vault', stream: d.stream, topic: d.topic });

    await connectDb();
    const patch: Record<string, unknown> = {};
    if (d.title) patch.title = d.title;
    if (d.titleBn !== undefined) patch.titleBn = d.titleBn;
    if (d.formulas) {
      patch.formulas = d.formulas.map((f) => ({ ...f, latex: formatLatexToPlainMath(f.latex) }));
    }
    if (d.cheatSheetSummary) patch.cheatSheetSummary = d.cheatSheetSummary;

    const updated = await MathFormulaVault.findOneAndUpdate(
      { stream: d.stream, topic: d.topic },
      { $set: patch },
      { new: true }
    ).lean();
    if (!updated) return apiError('Formula topic not found', 404);

    await recordAuditLog({
      ctx: auth.ctx,
      method: 'PATCH',
      endpoint: '/api/admin/exam-tricks',
      payloadHash: parsedBody.payloadHash,
      dryRun: false,
      statusCode: 200,
      ok: true,
      recordId: String(updated._id),
      startedAt,
    });

    return apiOk(updated);
  }

  const validation = ExamTrickPatchSchema.safeParse(parsedBody.body);
  if (!validation.success) return zodErrorResponse(validation.error, 400);

  const d = validation.data;
  if (dryRun) return apiOk({ dryRun: true, kind: 'tricks', id: d.id });

  await connectDb();
  const existing = await ExamTrick.findOne({ id: d.id }).lean();
  if (!existing) return apiError('Exam trick not found', 404);

  const nextLatex = d.latex ?? existing.latex;
  const nextPlainInput = d.plain ?? (d.latex ? undefined : existing.plain);
  const formulaCheck = validateTrickFormulaAndPlain(nextLatex, nextPlainInput);
  if ('error' in formulaCheck) {
    return apiError(formulaCheck.error, 400);
  }

  const nextTitleEn = d.titleEn ?? existing.titleEn;
  const nextNormalizedKey = buildTrickNormalizedKey(nextTitleEn, formulaCheck.latex);
  const duplicate = await ExamTrick.findOne({
    normalizedKey: nextNormalizedKey,
    id: { $ne: d.id },
    status: { $ne: 'archived' },
  })
    .select({ id: 1 })
    .lean();
  if (duplicate) {
    return apiError(`Duplicate formula+title detected (matches "${duplicate.id}")`, 409);
  }

  const patch: Record<string, unknown> = {
    latex: formulaCheck.latex,
    plain: formulaCheck.plain,
    normalizedKey: nextNormalizedKey,
  };
  if (d.titleBn !== undefined) patch.titleBn = d.titleBn;
  if (d.titleEn !== undefined) patch.titleEn = d.titleEn;
  if (d.subject !== undefined) patch.subject = d.subject;
  if (d.examTags !== undefined) {
    patch.examTags = d.examTags;
    patch.practice = d.examTags.length === 0 ? true : Boolean(d.practice ?? existing.practice);
  } else if (d.practice !== undefined) {
    patch.practice = d.practice;
  }
  if (d.hookQuestion !== undefined) patch.hookQuestion = d.hookQuestion;
  if (d.options !== undefined) patch.options = d.options;
  if (d.correctIndex !== undefined) patch.correctIndex = d.correctIndex;
  if (d.whyLine !== undefined) patch.whyLine = d.whyLine;
  if (d.trapLine !== undefined) patch.trapLine = d.trapLine;
  if (d.repeatVerified !== undefined) patch.repeatVerified = d.repeatVerified;
  if (d.whenToUse !== undefined) patch.whenToUse = d.whenToUse;
  if (d.example !== undefined) patch.example = d.example;
  if (d.trap !== undefined) patch.trap = d.trap;
  if (d.redirectUrl !== undefined) patch.redirectUrl = d.redirectUrl;
  if (d.status !== undefined) patch.status = d.status;
  if (d.publishDate !== undefined) patch.publishDate = d.publishDate;
  if (d.source !== undefined) patch.source = d.source;

  const updated = await ExamTrick.findOneAndUpdate(
    { id: d.id },
    { $set: patch },
    { new: true }
  ).lean();

  invalidateExamTricksCache();

  await recordAuditLog({
    ctx: auth.ctx,
    method: 'PATCH',
    endpoint: '/api/admin/exam-tricks',
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: d.id,
    startedAt,
  });

  return apiOk(updated);
}

export async function DELETE(req: NextRequest) {
  const startedAt = Date.now();
  const auth = requireAdminApi(req, 'content-write');
  if ('response' in auth) return auth.response;

  const id = new URL(req.url).searchParams.get('id');
  if (!id) return apiError('Query param "id" is required', 400);

  if (isDryRun(req)) {
    return apiOk({ dryRun: true, id, status: 'archived' });
  }

  await connectDb();
  const archived = await ExamTrick.findOneAndUpdate(
    { id },
    { $set: { status: 'archived' } },
    { new: true }
  ).lean();

  if (!archived) return apiError('Exam trick not found', 404);

  invalidateExamTricksCache();

  await recordAuditLog({
    ctx: auth.ctx,
    method: 'DELETE',
    endpoint: '/api/admin/exam-tricks',
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: id,
    startedAt,
  });

  return apiOk({ id, status: 'archived' });
}
