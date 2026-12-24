import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import UserProgress from '@/lib/models/UserProgress';
import ChallengeAttempt from '@/lib/models/ChallengeAttempt';
import TrackEvent from '@/lib/models/TrackEvent';
import MistakeVault from '@/lib/models/MistakeVault';
import { getRequestUserEmail } from '@/lib/request-user';
import { dhakaWeekKey, todayDhaka } from '@/lib/date-dhaka';

export const dynamic = 'force-dynamic';

/**
 * GET /api/user/retention-summary
 * Returns honest streak, weekly freeze status, 3/7/14 milestones,
 * today's 3-item checklist (daily10, concept, mistakeReview), and due mistake count.
 */
export async function GET(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) {
    return NextResponse.json({ success: true, guest: true });
  }

  await connectDb();
  const todayStr = todayDhaka();
  const dayStart = new Date(`${todayStr}T00:00:00+06:00`);
  const now = new Date();
  const currentWeek = dhakaWeekKey(now);

  const [profile, progress, daily10Today, conceptToday, mistakeReviewToday, dueMistakeCount] =
    await Promise.all([
      UserProfile.findOne({ email })
        .select('streakCount streakFreezeWeek badges reminderPreferences onboardingCompletedAt')
        .lean(),
      UserProgress.findOne({ userEmail: email }).select('streak longestStreak').lean(),
      ChallengeAttempt.exists({ userEmail: email, date: todayStr }),
      TrackEvent.exists({
        userEmail: email,
        name: { $in: ['concept_answer', 'concept_view'] },
        createdAt: { $gte: dayStart },
      }),
      TrackEvent.exists({
        userEmail: email,
        name: 'mistake_review',
        createdAt: { $gte: dayStart },
      }),
      MistakeVault.countDocuments({
        userEmail: email,
        isResolved: false,
        $or: [
          { 'sm2.dueDate': { $lte: now } },
          { sm2: { $exists: false } },
          { 'sm2.dueDate': null },
        ],
      }),
    ]);

  const streak = Math.max((progress as any)?.streak || 0, (profile as any)?.streakCount || 0);
  const longestStreak = Math.max((progress as any)?.longestStreak || 0, streak);
  const freezeAvailable = (profile as any)?.streakFreezeWeek !== currentWeek;
  const milestones = [3, 7, 14].map((days) => ({
    days,
    achieved: streak >= days || longestStreak >= days,
  }));

  return NextResponse.json({
    success: true,
    guest: false,
    streak,
    longestStreak,
    freezeAvailable,
    milestones,
    checklist: {
      daily10: Boolean(daily10Today),
      concept: Boolean(conceptToday),
      mistakeReview: Boolean(mistakeReviewToday),
    },
    dueMistakeCount,
    reminderEnabled: Boolean((profile as any)?.reminderPreferences?.enabled),
    onboardingCompleted: Boolean((profile as any)?.onboardingCompletedAt),
  });
}
