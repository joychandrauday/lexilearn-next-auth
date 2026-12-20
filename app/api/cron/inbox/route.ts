import { NextRequest, NextResponse } from 'next/server';
import { resolveKeyAuth, checkRateLimit } from '@/lib/admin/api-guard';
import { syncInbox } from '@/lib/imap';

export const runtime = 'nodejs';
export const maxDuration = 60;

/**
 * External cron entry point for IMAP sync.
 * Auth: x-owlprep-key (OWL_PREP_ADMIN_KEY / MUSE / READ key).
 * Never exposes mailbox contents - only counts.
 */
async function handle(req: NextRequest) {
  const ctx = resolveKeyAuth(req);
  if (!ctx) return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  if (!checkRateLimit(`cron-inbox:${ctx.actor}`)) {
    return NextResponse.json({ ok: false, error: 'Rate limit exceeded' }, { status: 429 });
  }
  const limit = Number(new URL(req.url).searchParams.get('limit') || 20);
  const result = await syncInbox({ limit });
  if (!result.ok) {
    return NextResponse.json({ ok: false, error: 'IMAP not configured', needs: result.needs }, { status: 503 });
  }
  return NextResponse.json({
    ok: true,
    fetched: result.fetched,
    inserted: result.inserted,
    skipped: result.skipped,
    statuses: result.statuses,
    errors: result.errors,
  });
}

export async function GET(req: NextRequest) {
  return handle(req);
}

export async function POST(req: NextRequest) {
  return handle(req);
}
