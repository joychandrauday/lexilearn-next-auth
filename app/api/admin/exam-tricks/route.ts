import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDb } from '@/lib/db';
import MathFormulaVault from '@/lib/models/MathFormulaVault';
import { formatLatexToPlainMath } from '@/lib/math/format-math';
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

function hasBalancedDelimiters(text: string): boolean {
  const stack: string[] = [];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  for (const ch of text) {
    if (ch === '(' || ch === '[' || ch === '{') stack.push(ch);
    else if (ch === ')' || ch === ']' || ch === '}') {
      if (stack.pop() !== pairs[ch]) return false;
    }
  }
  return stack.length === 0;
}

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

const ExamTricksUpsertSchema = z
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

const ExamTricksPatchSchema = z
  .object({
    stream: z.enum(['bank', 'bcs', 'primary_ntrca']),
    topic: z.string().trim().min(1),
    title: z.string().trim().min(2).optional(),
    titleBn: z.string().trim().optional(),
    formulas: z.array(FormulaItemSchema).min(1).optional(),
    cheatSheetSummary: z.array(z.string().trim()).optional(),
  })
  .strict();

export async function GET(req: NextRequest) {
  const auth = requireAdminApi(req, 'read');
  if ('response' in auth) return auth.response;

  const sp = new URL(req.url).searchParams;
  const stream = sp.get('stream');
  const { page, limit, skip } = parsePagination(req, 25, 100);

  const filter: Record<string, unknown> = {};
  if (stream) filter.stream = stream;

  await connectDb();
  const [total, items] = await Promise.all([
    MathFormulaVault.countDocuments(filter),
    MathFormulaVault.find(filter).sort({ stream: 1, topic: 1 }).skip(skip).limit(limit).lean(),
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
  const validation = ExamTricksUpsertSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  // Normalize formulas to preserve plain-text grouping cleanly
  const normalizedFormulas = d.formulas.map((f) => ({
    ...f,
    latex: formatLatexToPlainMath(f.latex),
  }));

  if (!dryRun) {
    const idem = await checkIdempotency(req, '/api/admin/exam-tricks', parsedBody.payloadHash);
    if (idem.replayedResponse) return idem.replayedResponse;
  }

  if (dryRun) {
    return apiOk({ dryRun: true, stream: d.stream, topic: d.topic, formulas: normalizedFormulas });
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

export async function PATCH(req: NextRequest) {
  const startedAt = Date.now();
  const auth = requireAdminApi(req, 'content-write');
  if ('response' in auth) return auth.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);
  const validation = ExamTricksPatchSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  if (dryRun) return apiOk({ dryRun: true, stream: d.stream, topic: d.topic });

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
