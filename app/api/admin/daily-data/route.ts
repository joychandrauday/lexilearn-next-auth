import { timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import {
  DAILY_DATA_TYPES,
  DailyData,
  DailyDataType,
} from '@/lib/models/DailyData';

export const runtime = 'nodejs';

function unauthorized() {
  return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
}

function badRequest(error: string) {
  return NextResponse.json({ ok: false, error }, { status: 400 });
}

/** Header x-owlprep-key must equal OWL_PREP_ADMIN_KEY. */
function isAuthorized(req: NextRequest): boolean {
  const expected = process.env.OWL_PREP_ADMIN_KEY;
  const provided = req.headers.get('x-owlprep-key');
  if (!expected || !provided) return false;

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function isValidDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function isDailyDataType(value: unknown): value is DailyDataType {
  return (
    typeof value === 'string' &&
    (DAILY_DATA_TYPES as readonly string[]).includes(value)
  );
}

const BLOCKED_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * Payload must be inert JSON data: no Mongo operator keys ($where, $function…),
 * no dotted keys, no prototype-pollution keys. Bangla strings pass unchanged.
 */
function isSafeJson(value: unknown, depth = 0): boolean {
  if (depth > 50) return false;
  if (value === null) return true;

  const kind = typeof value;
  if (kind === 'string' || kind === 'boolean') return true;
  if (kind === 'number') return Number.isFinite(value as number);
  if (Array.isArray(value)) return value.every((item) => isSafeJson(item, depth + 1));

  if (kind === 'object') {
    const proto = Object.getPrototypeOf(value);
    if (proto !== Object.prototype && proto !== null) return false;

    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      if (key.startsWith('$') || key.includes('.') || BLOCKED_KEYS.has(key)) {
        return false;
      }
      if (!isSafeJson(item, depth + 1)) return false;
    }
    return true;
  }

  return false;
}

async function upsert(date: string, type: DailyDataType, payload: unknown) {
  return DailyData.findOneAndUpdate(
    { date, type },
    { $set: { payload } },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
      runValidators: true,
    }
  ).lean();
}

// POST /api/admin/daily-data
// Body: { date: "YYYY-MM-DD", type: "today|capsule|pack|circular|post-log|daily10", payload: any }
export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) return unauthorized();

  let body: any;
  try {
    body = await req.json();
  } catch {
    return badRequest('Invalid JSON body');
  }

  const date = typeof body?.date === 'string' ? body.date.trim() : '';
  const type = body?.type;
  const payload = body?.payload;

  if (!isValidDate(date)) return badRequest('date must be a valid YYYY-MM-DD');
  if (!isDailyDataType(type)) {
    return badRequest(`type must be one of: ${DAILY_DATA_TYPES.join(', ')}`);
  }
  if (payload === undefined || payload === null) {
    return badRequest('payload is required');
  }
  if (!isSafeJson(payload)) {
    return badRequest('payload must be inert JSON data');
  }

  try {
    await connectDb();
    // Make sure the unique (date, type) index exists before the first upsert.
    await DailyData.init();

    let doc;
    try {
      doc = await upsert(date, type, payload);
    } catch (error: any) {
      // Two concurrent first-writes can race on the unique index; retry once.
      if (error?.code !== 11000) throw error;
      doc = await upsert(date, type, payload);
    }

    if (!doc) {
      return NextResponse.json({ ok: false, error: 'Upsert failed' }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      id: String(doc._id),
      updatedAt: doc.updatedAt,
    });
  } catch (error: any) {
    console.error('POST /api/admin/daily-data error:', error);
    return NextResponse.json(
      { ok: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}

// GET /api/admin/daily-data?date=YYYY-MM-DD&type=today
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) return unauthorized();

  const { searchParams } = new URL(req.url);
  const date = (searchParams.get('date') || '').trim();
  const type = searchParams.get('type');

  if (!isValidDate(date)) return badRequest('date must be a valid YYYY-MM-DD');
  if (!isDailyDataType(type)) {
    return badRequest(`type must be one of: ${DAILY_DATA_TYPES.join(', ')}`);
  }

  try {
    await connectDb();
    const doc = await DailyData.findOne({ date, type }).lean();
    if (!doc) {
      return NextResponse.json({ ok: false, error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ ok: true, data: doc });
  } catch (error: any) {
    console.error('GET /api/admin/daily-data error:', error);
    return NextResponse.json(
      { ok: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
