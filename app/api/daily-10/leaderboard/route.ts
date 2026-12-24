import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import ChallengeAttempt from '../../../../lib/models/ChallengeAttempt';
import UserProfile from '../../../../lib/models/UserProfile';
import { addDays, isValidDateStr, todayDhaka } from '../../../../lib/date-dhaka';
import { getRequestUserEmail } from '../../../../lib/request-user';

function maskEmail(email: string): string {
  const [user, domain] = String(email || '').split('@');
  if (!domain) return 'শিক্ষার্থী';
  return `${user.slice(0, 1)}***@${domain}`;
}

/**
 * GET /api/daily-10/leaderboard?date=YYYY-MM-DD&scope=daily|weekly
 * Daily: Top 20 by score, then fastest time.
 * Weekly: Opt-in weekly leaderboard + caller's own private rank.
 */
export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const { searchParams } = new URL(req.url);
    const scope = searchParams.get('scope') || 'daily';
    const date = searchParams.get('date') || todayDhaka();
    if (!isValidDateStr(date)) {
      return NextResponse.json({ success: false, error: 'Invalid date' }, { status: 400 });
    }

    if (scope === 'weekly') {
      const since = addDays(date, -6);
      const viewerEmail = await getRequestUserEmail(req);

      const agg = await ChallengeAttempt.aggregate([
        { $match: { date: { $gte: since, $lte: date } } },
        {
          $group: {
            _id: '$userEmail',
            totalScore: { $sum: '$score' },
            totalTime: { $sum: '$timeSeconds' },
            days: { $sum: 1 },
            displayName: { $last: '$displayName' },
          },
        },
        { $sort: { totalScore: -1, totalTime: 1 } },
      ]);

      const optInProfiles = await UserProfile.find({ leaderboardOptIn: true })
        .select('email name')
        .lean();
      const optInMap = new Map(
        (optInProfiles as any[]).map((p) => [String(p.email).toLowerCase(), p.name])
      );

      let myPrivateRank: { rank: number; totalScore: number; days: number } | null = null;
      const entries: any[] = [];
      let rankCounter = 0;

      (agg as any[]).forEach((row, idx) => {
        const email = String(row._id || '').toLowerCase();
        if (viewerEmail && email === viewerEmail) {
          myPrivateRank = { rank: idx + 1, totalScore: row.totalScore, days: row.days };
        }
        const optedName = row.displayName || optInMap.get(email);
        if (optedName && entries.length < 15) {
          rankCounter += 1;
          entries.push({
            rank: rankCounter,
            name: optedName,
            optedIn: true,
            score: row.totalScore,
            days: row.days,
            timeSeconds: row.totalTime,
          });
        }
      });

      return NextResponse.json({ success: true, scope: 'weekly', since, date, entries, myPrivateRank });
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

    return NextResponse.json({ success: true, scope: 'daily', date, entries });
  } catch (error: any) {
    console.error('GET /api/daily-10/leaderboard error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
