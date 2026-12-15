import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import ChallengeAttempt from '../../../../lib/models/ChallengeAttempt';
import { isValidDateStr, todayDhaka } from '../../../../lib/date-dhaka';

function maskEmail(email: string): string {
  const [user, domain] = String(email || '').split('@');
  if (!domain) return 'শিক্ষার্থী';
  return `${user.slice(0, 1)}***@${domain}`;
}

/**
 * GET /api/daily-10/leaderboard?date=YYYY-MM-DD
 * Top 20 by score, then fastest time. Only opt-in display names are shown;
 * everyone else is masked - raw emails never leave the server.
 */
export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const { searchParams } = new URL(req.url);
    const date = searchParams.get('date') || todayDhaka();
    if (!isValidDateStr(date)) {
      return NextResponse.json({ success: false, error: 'Invalid date' }, { status: 400 });
    }

    const attempts = await ChallengeAttempt.find({ date })
      .sort({ score: -1, timeSeconds: 1 })
      .limit(20)
      .lean();

    const entries = (attempts as any[]).map((a, i) => ({
      rank: i + 1,
      name: a.displayName || maskEmail(a.userEmail),
      optedIn: Boolean(a.displayName),
      score: a.score,
      total: a.total,
      timeSeconds: a.timeSeconds,
    }));

    return NextResponse.json({ success: true, date, entries });
  } catch (error: any) {
    console.error('GET /api/daily-10/leaderboard error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
