import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../lib/db';
import ChallengeAttempt from '../../../lib/models/ChallengeAttempt';
import UserProfile from '../../../lib/models/UserProfile';
import { buildReview, getChallengeQuestions, getOrCreateDailyChallenge } from '../../../lib/daily-10';
import { getRequestUserEmail } from '../../../lib/request-user';
import { isValidDateStr, todayDhaka } from '../../../lib/date-dhaka';

/**
 * GET /api/daily-10?date=YYYY-MM-DD
 * Shared practice-safe questions + (if logged in) the user's attempt review.
 */
export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const { searchParams } = new URL(req.url);
    const date = searchParams.get('date') || todayDhaka();
    if (!isValidDateStr(date)) {
      return NextResponse.json({ success: false, error: 'Invalid date' }, { status: 400 });
    }

    const [challenge, questions, email] = await Promise.all([
      getOrCreateDailyChallenge(date),
      getChallengeQuestions(date),
      getRequestUserEmail(req),
    ]);

    let attempt: any = null;
    let review: any = null;
    let streak: number | null = null;
    let draftProgress: any = null;
    let reminderEnabled = false;

    if (email) {
      const [profile, existing] = await Promise.all([
        UserProfile.findOne({ email }).lean(),
        ChallengeAttempt.findOne({ userEmail: email, date }).lean(),
      ]);
      streak = (profile as any)?.daily10Streak || 0;
      reminderEnabled = Boolean((profile as any)?.reminderPreferences?.enabled);
      if (!existing && (profile as any)?.daily10Draft?.date === date) {
        draftProgress = (profile as any).daily10Draft;
      }
      if (existing) {
        attempt = {
          score: (existing as any).score,
          total: (existing as any).total,
          timeSeconds: (existing as any).timeSeconds,
          displayName: (existing as any).displayName || '',
        };
        review = await buildReview(
          ((challenge as any)?.questionIds || []) as string[],
          ((existing as any).answers || []) as any[]
        );
      }
    }

    return NextResponse.json(
      {
        success: true,
        date,
        theme: (challenge as any)?.theme || '',
        questions,
        hasAttempt: Boolean(attempt),
        attempt,
        review,
        streak,
        draftProgress,
        reminderEnabled,
      },
      email
        ? undefined
        : { headers: { 'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600' } }
    );
  } catch (error: any) {
    console.error('GET /api/daily-10 error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
