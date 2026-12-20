import { NextRequest } from 'next/server';
import { connectDb } from '@/lib/db';
import EnglishIdiom from '@/lib/models/EnglishIdiom';
import { EconomicStat } from '@/lib/models/EconomicStat';
import {
  apiError,
  apiOk,
  authorizeAdmin,
  parseJsonWithLimit,
  parsePagination,
  recordAuditLog,
} from '@/lib/admin/api-guard';

export const runtime = 'nodejs';

const IDIOM_EXAMS = ['bank', 'bcs', 'primary', 'others'];

/** GET /api/admin/language?kind=idiom|gk&q=&page= */
export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  const sp = new URL(req.url).searchParams;
  const kind = sp.get('kind') === 'gk' ? 'gk' : 'idiom';
  const q = (sp.get('q') || '').trim();
  const { page, limit, skip } = parsePagination(req, 25, 200);

  if (kind === 'idiom') {
    const filter: Record<string, any> = {};
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ idiom: rx }, { meaning: rx }, { banglaMeaning: rx }];
    }
    const [total, items] = await Promise.all([
      EnglishIdiom.countDocuments(filter),
      EnglishIdiom.find(filter).sort({ serial: 1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);
    return apiOk({ kind, items, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } });
  }

  const filter: Record<string, any> = {};
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ titleEn: rx }, { titleBn: rx }, { indicatorKey: rx }];
  }
  const category = sp.get('category') || '';
  if (category) filter.category = category;
  const [total, items] = await Promise.all([
    EconomicStat.countDocuments(filter),
    EconomicStat.find(filter).sort({ order: 1, titleBn: 1 }).skip(skip).limit(limit).lean(),
  ]);
  return apiOk({ kind, items, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } });
}

/** POST /api/admin/language - create/update an idiom or a GK/economic stat. */
export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const auth = await authorizeAdmin(req, 'content-write');
  if ('response' in auth) return auth.response;

  const parsed = await parseJsonWithLimit(req, 256 * 1024);
  if ('response' in parsed) return parsed.response;
  const body = parsed.body as Record<string, any>;
  const kind = body.kind === 'gk' ? 'gk' : 'idiom';

  await connectDb();
  let saved: any;

  if (kind === 'idiom') {
    const idiom = String(body.idiom || '').trim();
    const meaning = String(body.meaning || '').trim();
    const banglaMeaning = String(body.banglaMeaning || '').trim();
    if (!idiom || !meaning || !banglaMeaning) return apiError('idiom, meaning ও banglaMeaning দিন', 400);
    const exam = Array.isArray(body.exam) ? body.exam.filter((e: any) => IDIOM_EXAMS.includes(String(e))) : undefined;
    const doc: Record<string, any> = {
      idiom,
      meaning,
      banglaMeaning,
      example: String(body.example || '').trim(),
      difficulty: ['easy', 'medium', 'hard'].includes(body.difficulty) ? body.difficulty : 'medium',
      tags: Array.isArray(body.tags) ? body.tags.map((t: any) => String(t).trim()).filter(Boolean) : [],
      userEmail: auth.ctx.actor,
    };
    if (exam?.length) doc.exam = exam;
    if (body.id) {
      saved = await EnglishIdiom.findByIdAndUpdate(body.id, { $set: doc }, { new: true });
      if (!saved) return apiError('Idiom not found', 404);
    } else {
      saved = await EnglishIdiom.findOneAndUpdate({ idiom }, { $set: doc }, { upsert: true, new: true, setDefaultsOnInsert: true });
    }
  } else {
    const indicatorKey = String(body.indicatorKey || '').trim();
    const titleEn = String(body.titleEn || '').trim();
    const titleBn = String(body.titleBn || '').trim();
    const benchmarkData = String(body.benchmarkData || '').trim();
    const benchmarkDataBn = String(body.benchmarkDataBn || '').trim();
    const timeframe = String(body.timeframe || '').trim();
    const source = String(body.source || '').trim();
    const category = String(body.category || '').trim();
    if (!indicatorKey || !titleEn || !titleBn || !benchmarkData || !benchmarkDataBn || !timeframe || !source || !category) {
      return apiError('indicatorKey, titleEn, titleBn, benchmarkData, benchmarkDataBn, timeframe, source, category সব দরকার', 400);
    }
    const doc: Record<string, any> = {
      indicatorKey,
      titleEn,
      titleBn,
      benchmarkData,
      benchmarkDataBn,
      timeframe,
      timeframeBn: String(body.timeframeBn || ''),
      source,
      sourceUrl: String(body.sourceUrl || 'https://www.bb.org.bd'),
      category,
      examRelevance: ['CRITICAL_HIGH', 'HIGH', 'MEDIUM'].includes(body.examRelevance) ? body.examRelevance : 'HIGH',
      examTipBn: String(body.examTipBn || ''),
      tags: Array.isArray(body.tags) ? body.tags.map((t: any) => String(t).trim()).filter(Boolean) : undefined,
      isVerified: body.isVerified !== false,
    };
    if (doc.tags === undefined) delete doc.tags;
    saved = await EconomicStat.findOneAndUpdate({ indicatorKey }, { $set: doc }, { upsert: true, new: true, setDefaultsOnInsert: true });
  }

  await recordAuditLog({
    ctx: auth.ctx,
    method: 'POST',
    endpoint: '/api/admin/language',
    payloadHash: parsed.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: String(saved?._id || ''),
    responseSnapshot: { kind, id: String(saved?._id || '') },
    startedAt,
  });

  return apiOk({ kind, item: saved });
}

/** DELETE /api/admin/language?kind=idiom|gk&id= */
export async function DELETE(req: NextRequest) {
  const startedAt = Date.now();
  const auth = await authorizeAdmin(req, 'admin');
  if ('response' in auth) return auth.response;

  const sp = new URL(req.url).searchParams;
  const kind = sp.get('kind') === 'gk' ? 'gk' : 'idiom';
  const id = sp.get('id') || '';
  if (!id) return apiError('id required', 400);

  await connectDb();
  const deleted = kind === 'gk' ? await EconomicStat.findByIdAndDelete(id) : await EnglishIdiom.findByIdAndDelete(id);

  await recordAuditLog({
    ctx: auth.ctx,
    method: 'DELETE',
    endpoint: '/api/admin/language',
    dryRun: false,
    statusCode: deleted ? 200 : 404,
    ok: Boolean(deleted),
    recordId: id,
    startedAt,
  });

  if (!deleted) return apiError('Not found', 404);
  return apiOk({ kind, id, deleted: true });
}
