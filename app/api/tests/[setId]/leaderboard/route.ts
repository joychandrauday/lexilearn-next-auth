import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../../lib/db';
import TestAttempt from '../../../../../lib/models/TestAttempt';
import { getMockLeaderboard } from '../../../../../lib/prepare/queries';
import { getRequestUserEmail } from '../../../../../lib/request-user';

export const dynamic = 'force-dynamic';

/**
 * GET  /api/tests/[setId]/leaderboard — opt-in entries only (displayName set).
 * POST /api/tests/[setId]/leaderboard { displayName } — opt in/out on the
 * caller's latest attempt for this set. Identity from session server-side.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ setId: string }> }
) {
  try {
    const { setId } = await params;
    const entries = await getMockLeaderboard(decodeURIComponent(setId), 50);
    return NextResponse.json({ success: true, entries });
  } catch (err: any) {
    console.error('GET leaderboard error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ setId: string }> }
) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json({ success: false, error: 'লিডারবোর্ডে নাম দেখাতে লগইন করো' }, { status: 401 });
    }
    const { setId } = await params;
    const body = await req.json().catch(() => ({}));
    const displayName = String(body.displayName || '').slice(0, 40).trim();
    await connectDb();
    const attempt: any = await TestAttempt.findOne({
      setSlug: decodeURIComponent(setId),
      userEmail: email,
    }).sort({ completedAt: -1 });
    if (!attempt) {
      return NextResponse.json(
        { success: false, error: 'এই সেটে তোমার কোনো জমা দেওয়া টেস্ট পাওয়া যায়নি — আগে টেস্টটা শেষ করো' },
        { status: 404 }
      );
    }
    attempt.displayName = displayName;
    await attempt.save();
    return NextResponse.json({ success: true, displayName });
  } catch (err: any) {
    console.error('POST leaderboard error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}
