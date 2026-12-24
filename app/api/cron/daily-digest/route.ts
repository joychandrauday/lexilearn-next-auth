import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import ChallengeAttempt from '@/lib/models/ChallengeAttempt';
import TestAttempt from '@/lib/models/TestAttempt';
import TrackEvent from '@/lib/models/TrackEvent';
import AdminSetting from '@/lib/models/AdminSetting';
import { sendAdminDailyDigest } from '@/lib/telegram';
import { addDays, todayDhaka } from '@/lib/date-dhaka';

export const dynamic = 'force-dynamic';

/**
 * GET /api/cron/daily-digest
 * Sends the daily admin Telegram digest (logins, completions, inactive 3d/7d list).
 * Deduplicated per Asia/Dhaka date.
 */
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization');
  const isVercelCron = req.headers.get('x-vercel-cron') === '1';
  const isAuthorized =
    isVercelCron || (Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`);

  if (!isAuthorized) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    await connectDb();
    const dateStr = todayDhaka();
    const force = req.nextUrl.searchParams.get('force') === '1';

    if (!force) {
      const sent = await AdminSetting.findOne({ key: 'last_daily_digest_date' }).lean();
      if ((sent as any)?.value === dateStr) {
        return NextResponse.json({ success: true, skipped: true, reason: 'already_sent_today' });
      }
    }

    const dayStart = new Date(`${dateStr}T00:00:00+06:00`);
    const d3Start = new Date(`${addDays(dateStr, -4)}T00:00:00+06:00`);
    const d3End = new Date(`${addDays(dateStr, -3)}T23:59:59+06:00`);
    const d7Start = new Date(`${addDays(dateStr, -8)}T00:00:00+06:00`);
    const d7End = new Date(`${addDays(dateStr, -7)}T23:59:59+06:00`);

    const [
      loginsCount,
      daily10Count,
      mocksCount,
      mistakeReviewsCount,
      conceptAnswersCount,
      inactive3d,
      inactive7d,
    ] = await Promise.all([
      UserProfile.countDocuments({ lastActiveAt: { $gte: dayStart } }),
      ChallengeAttempt.countDocuments({ date: dateStr }),
      TestAttempt.countDocuments({ completedAt: { $gte: dayStart } }),
      TrackEvent.countDocuments({ name: 'mistake_review', createdAt: { $gte: dayStart } }),
      TrackEvent.countDocuments({ name: 'concept_answer', createdAt: { $gte: dayStart } }),
      UserProfile.find({
        role: { $ne: 'ADMIN' },
        lastActiveAt: { $gte: d3Start, $lte: d3End },
      })
        .select('email name')
        .limit(30)
        .lean(),
      UserProfile.find({
        role: { $ne: 'ADMIN' },
        lastActiveAt: { $gte: d7Start, $lte: d7End },
      })
        .select('email name')
        .limit(30)
        .lean(),
    ]);

    const result = await sendAdminDailyDigest({
      dateStr,
      loginsCount,
      completions: {
        daily10: daily10Count,
        mocks: mocksCount,
        mistakeReviews: mistakeReviewsCount,
        conceptAnswers: conceptAnswersCount,
      },
      inactive3d: (inactive3d as any[]).map((u) => ({ email: u.email, name: u.name })),
      inactive7d: (inactive7d as any[]).map((u) => ({ email: u.email, name: u.name })),
    });

    if (result.ok) {
      await AdminSetting.findOneAndUpdate(
        { key: 'last_daily_digest_date' },
        { $set: { value: dateStr } },
        { upsert: true }
      );
    }

    return NextResponse.json({ success: true, dateStr, telegram: result });
  } catch (err: any) {
    console.error('GET /api/cron/daily-digest error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Digest failed' }, { status: 500 });
  }
}
