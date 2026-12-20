import { NextRequest } from 'next/server';
import { connectDb } from '@/lib/db';
import Word from '@/lib/models/Word';
import {
  apiError,
  apiOk,
  authorizeAdmin,
  parseJsonWithLimit,
  parsePagination,
  recordAuditLog,
} from '@/lib/admin/api-guard';

export const runtime = 'nodejs';

const EXAMS = ['bcs', 'bank', 'primary', 'ntrca', 'others'];

/** GET /api/admin/words?q=&page= - recent vocabulary for the add-word screen. */
export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  const sp = new URL(req.url).searchParams;
  const q = (sp.get('q') || '').trim();
  const { page, limit, skip } = parsePagination(req, 20, 100);
  const filter: Record<string, any> = {};
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ word: rx }, { bangla: rx }, { meaning: rx }];
  }
  const [total, items] = await Promise.all([
    Word.countDocuments(filter),
    Word.find(filter)
      .sort({ updatedAt: -1 })
      .skip(skip)
      .limit(limit)
      .select('word bangla meaning partOfSpeech exam examTags verificationScore createdAt')
      .lean(),
  ]);
  return apiOk({ items, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } });
}

/** POST /api/admin/words - add a verified vocabulary entry. */
export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const auth = await authorizeAdmin(req, 'content-write');
  if ('response' in auth) return auth.response;

  const parsed = await parseJsonWithLimit(req, 128 * 1024);
  if ('response' in parsed) return parsed.response;
  const body = parsed.body as Record<string, any>;

  const word = String(body.word || '').trim().toLowerCase();
  const bangla = String(body.bangla || '').trim();
  const meaning = String(body.meaning || '').trim();
  if (!word || !bangla) return apiError('ইংরেজি শব্দ ও বাংলা অর্থ দিন', 400);
  if (!/^[a-zA-Z][a-zA-Z\s'-]{1,60}$/.test(word)) return apiError('শব্দটি শুধু ইংরেজি অক্ষরে দিন', 400);

  const exam = EXAMS.includes(String(body.exam)) ? String(body.exam) : 'bcs';
  const examTags = Array.isArray(body.examTags)
    ? body.examTags.map((t: any) => String(t).trim()).filter(Boolean).slice(0, 20)
    : String(body.examTags || '')
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean)
        .slice(0, 20);

  await connectDb();
  const existing = await Word.findOne({ word });
  if (existing) return apiError('এই শব্দ আগেই আছে — ভোকাবুলারি ডাটাবেস থেকে এডিট করুন', 409);

  const created = await Word.create({
    userEmail: auth.ctx.actor,
    word,
    bangla,
    meaning,
    partOfSpeech: String(body.partOfSpeech || '').trim(),
    example: String(body.example || '').trim(),
    mnemonic: String(body.mnemonic || '').trim(),
    synonyms: String(body.synonyms || '').split(',').map((s) => s.trim()).filter(Boolean),
    antonyms: String(body.antonyms || '').split(',').map((s) => s.trim()).filter(Boolean),
    exam,
    examTags: examTags.length ? examTags : [exam.toUpperCase()],
    frequencyCount: Math.max(1, examTags.length),
    isMostRepeated: examTags.length >= 2,
    verificationScore: Math.min(100, Math.max(0, Number(body.verificationScore) || 95)),
    verificationStatus: 'verified',
    status: 'approved',
    verifiedBy: auth.ctx.actor,
    contributedBy: 'admin',
    savedBy: [auth.ctx.actor],
    decks: ['admin'],
  });

  await recordAuditLog({
    ctx: auth.ctx,
    method: 'POST',
    endpoint: '/api/admin/words',
    payloadHash: parsed.payloadHash,
    dryRun: false,
    statusCode: 201,
    ok: true,
    recordId: String(created._id),
    responseSnapshot: { word: created.word, exam },
    startedAt,
  });

  return apiOk(created, 201);
}
