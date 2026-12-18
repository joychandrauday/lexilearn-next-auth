import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDb } from '@/lib/db';
import { DAILY_DATA_TYPES, DailyData, DailyDataType } from '@/lib/models/DailyData';
import {
  apiError,
  apiOk,
  checkIdempotency,
  isDryRun,
  isSafeJson,
  isValidDateStr,
  parseJsonWithLimit,
  parsePagination,
  recordAuditLog,
  requireAdminApi,
  zodErrorResponse,
} from '@/lib/admin/api-guard';

export const runtime = 'nodejs';

const DailyDataPostSchema = z
  .object({
    date: z.string().refine(isValidDateStr, 'date must be a valid YYYY-MM-DD'),
    type: z.enum(DAILY_DATA_TYPES),
    payload: z.unknown().refine((v) => v !== undefined && v !== null && isSafeJson(v), {
      message: 'payload is required and must be inert JSON data',
    }),
    status: z.enum(['active', 'deleted']).optional(),
  })
  .strict();

async function upsertDailyData(
  date: string,
  type: DailyDataType,
  payload: unknown,
  status: 'active' | 'deleted' = 'active'
) {
  return DailyData.findOneAndUpdate(
    { date, type },
    { $set: { payload, status } },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
      runValidators: true,
    }
  ).lean();
}

// POST /api/admin/daily-data
export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const auth = requireAdminApi(req, 'daily-write');
  if ('response' in auth) return auth.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);
  const validation = DailyDataPostSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const { date, type, payload, status } = validation.data;

  if (!dryRun) {
    const idem = await checkIdempotency(req, '/api/admin/daily-data', parsedBody.payloadHash);
    if (idem.replayedResponse) return idem.replayedResponse;
  }

  if (dryRun) {
    const snapshot = { dryRun: true, date, type, status: status || 'active' };
    await recordAuditLog({
      ctx: auth.ctx,
      method: 'POST',
      endpoint: '/api/admin/daily-data',
      payloadHash: parsedBody.payloadHash,
      dryRun: true,
      statusCode: 200,
      ok: true,
      responseSnapshot: snapshot,
      startedAt,
    });
    return apiOk(snapshot);
  }

  try {
    await connectDb();
    let doc;
    try {
      doc = await upsertDailyData(date, type, payload, status || 'active');
    } catch (error: any) {
      if (error?.code !== 11000) throw error;
      doc = await upsertDailyData(date, type, payload, status || 'active');
    }

    if (!doc) {
      return apiError('Upsert failed', 500);
    }

    const result = {
      id: String(doc._id),
      date: doc.date,
      type: doc.type,
      status: doc.status || 'active',
      updatedAt: doc.updatedAt,
    };

    await recordAuditLog({
      ctx: auth.ctx,
      method: 'POST',
      endpoint: '/api/admin/daily-data',
      idempotencyKey: req.headers.get('idempotency-key') || undefined,
      payloadHash: parsedBody.payloadHash,
      dryRun: false,
      statusCode: 200,
      ok: true,
      recordId: result.id,
      responseSnapshot: result,
      startedAt,
    });

    return apiOk(result, 200, { id: result.id, updatedAt: result.updatedAt });
  } catch (error: any) {
    await recordAuditLog({
      ctx: auth.ctx,
      method: 'POST',
      endpoint: '/api/admin/daily-data',
      payloadHash: parsedBody.payloadHash,
      dryRun: false,
      statusCode: 500,
      ok: false,
      error: error.message || 'Server error',
      startedAt,
    });
    return apiError(error.message || 'Server error', 500);
  }
}

// GET /api/admin/daily-data?date=YYYY-MM-DD&type=today  OR  ?type=post-log&page=1&limit=20
export async function GET(req: NextRequest) {
  const auth = requireAdminApi(req, 'read');
  if ('response' in auth) return auth.response;

  const sp = new URL(req.url).searchParams;
  const date = (sp.get('date') || '').trim();
  const type = sp.get('type');
  const includeDeleted = sp.get('includeDeleted') === '1';

  await connectDb();

  // Single lookup when both date and type are provided
  if (date || type) {
    if (date && !isValidDateStr(date)) {
      return apiError('date must be a valid YYYY-MM-DD', 400);
    }
    if (type && !(DAILY_DATA_TYPES as readonly string[]).includes(type)) {
      return apiError(`type must be one of: ${DAILY_DATA_TYPES.join(', ')}`, 400);
    }

    if (date && type) {
      const filter: Record<string, unknown> = { date, type };
      if (!includeDeleted) filter.status = { $ne: 'deleted' };
      const doc = await DailyData.findOne(filter).lean();
      if (!doc) return apiError('Not found', 404);
      return apiOk(doc);
    }
  }

  // Paginated list
  const { page, limit, skip } = parsePagination(req);
  const filter: Record<string, unknown> = {};
  if (date) filter.date = date;
  if (type) filter.type = type;
  if (!includeDeleted) filter.status = { $ne: 'deleted' };

  const [total, items] = await Promise.all([
    DailyData.countDocuments(filter),
    DailyData.find(filter).sort({ date: -1, updatedAt: -1 }).skip(skip).limit(limit).lean(),
  ]);

  return apiOk({
    items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

// DELETE /api/admin/daily-data?date=YYYY-MM-DD&type=post-log[&hard=1]
export async function DELETE(req: NextRequest) {
  const startedAt = Date.now();
  const sp = new URL(req.url).searchParams;
  const hard = sp.get('hard') === '1';
  const auth = requireAdminApi(req, hard ? 'admin' : 'daily-write');
  if ('response' in auth) return auth.response;

  const date = (sp.get('date') || '').trim();
  const type = sp.get('type') || '';
  if (!isValidDateStr(date)) return apiError('date must be a valid YYYY-MM-DD', 400);
  if (!(DAILY_DATA_TYPES as readonly string[]).includes(type)) {
    return apiError(`type must be one of: ${DAILY_DATA_TYPES.join(', ')}`, 400);
  }

  await connectDb();
  if (hard) {
    const deleted = await DailyData.findOneAndDelete({ date, type }).lean();
    if (!deleted) return apiError('Not found', 404);
    const snap = { id: String(deleted._id), hardDeleted: true };
    await recordAuditLog({
      ctx: auth.ctx,
      method: 'DELETE',
      endpoint: '/api/admin/daily-data',
      dryRun: false,
      statusCode: 200,
      ok: true,
      recordId: snap.id,
      responseSnapshot: snap,
      startedAt,
    });
    return apiOk(snap);
  }

  const updated = await DailyData.findOneAndUpdate(
    { date, type },
    { $set: { status: 'deleted' } },
    { new: true }
  ).lean();
  if (!updated) return apiError('Not found', 404);

  const snap = { id: String(updated._id), status: 'deleted' };
  await recordAuditLog({
    ctx: auth.ctx,
    method: 'DELETE',
    endpoint: '/api/admin/daily-data',
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: snap.id,
    responseSnapshot: snap,
    startedAt,
  });
  return apiOk(snap);
}
