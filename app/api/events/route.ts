import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../lib/db';
import TrackEvent from '../../../lib/models/TrackEvent';
import { checkRateLimit } from '../../../lib/rate-limit';
import { getRequestUserEmail } from '../../../lib/request-user';

export const runtime = 'nodejs';

const BLOCKED_META = /email|phone|mobile|name|user|address|password|token/i;

function cleanParams(params: unknown): Record<string, string | number | boolean> {
  if (!params || typeof params !== 'object') return {};
  const out: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params as Record<string, unknown>)) {
    if (BLOCKED_META.test(key)) continue;
    if (typeof value === 'string') out[key] = value.slice(0, 200);
    else if (typeof value === 'number' && Number.isFinite(value)) out[key] = value;
    else if (typeof value === 'boolean') out[key] = value;
  }
  return out;
}

/**
 * POST /api/events - privacy-light internal analytics.
 * No PII: metadata keys that look like identity are dropped, and the session
 * id is a random first-party cookie, never an IP or user id.
 */
export async function POST(req: NextRequest) {
  const ip = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown';
  if (!checkRateLimit(`events:${ip}`, 120, 60_000).ok) {
    return new NextResponse(null, { status: 429 });
  }

  try {
    const body = await req.json().catch(() => ({}));
    const name = String(body.name || '').trim().slice(0, 64);
    if (!/^[a-zA-Z0-9_:.\-]{1,64}$/.test(name)) {
      return NextResponse.json({ success: false, error: 'invalid event name' }, { status: 400 });
    }
    const path = String(body.path || '').slice(0, 300);
    const referrer = String(body.referrer || '').slice(0, 300);

    let sessionId = req.cookies.get('owl_sid')?.value || '';
    const isNew = !sessionId;
    if (isNew) sessionId = crypto.randomUUID();

    const userEmail = (await getRequestUserEmail(req)) || '';

    await connectDb();
    await TrackEvent.create({
      name,
      path,
      referrer,
      sessionId,
      userEmail,
      meta: cleanParams(body.params),
    });

    const res = NextResponse.json({ success: true });
    if (isNew) {
      res.cookies.set('owl_sid', sessionId, {
        httpOnly: true,
        sameSite: 'lax',
        maxAge: 60 * 60 * 24 * 365,
        path: '/',
      });
    }
    return res;
  } catch {
    // Analytics must never break the page.
    return new NextResponse(null, { status: 204 });
  }
}
