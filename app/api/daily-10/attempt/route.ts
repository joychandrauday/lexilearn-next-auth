import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import ChallengeAttempt from '../../../../lib/models/ChallengeAttempt';
import UserProfile from '../../../../lib/models/UserProfile';
import QuestionBankItem from '../../../../lib/models/QuestionBank';
import { buildReview, getOrCreateDailyChallenge } from '../../../../lib/daily-10';
import { getRequestUserEmail } from '../../../../lib/request-user';
import { addDays, dhakaWeekKey, isValidDateStr, todayDhaka } from '../../../../lib/date-dhaka';
import { recordAttempts } from '../../../../lib/attempts';
import { addMistakeToVault } from '../../../../lib/mistakes';
import { recordUserActivityStreakAndXp } from '../../../../lib/userStreakXp';

/**
 * POST /api/daily-10/attempt
 * body: { date, answers: [{ sourceId, selectedIndex }], timeSeconds }
 *
 * - correctness is checked here, server-side
 * - one scored attempt per user per day: a second submit returns the first
 *   attempt as review (never re-scores)
 * - guests get results but nothing is persisted
 * - overtime is allowed (timeSeconds is stored, never capped by the server)
 *
 * POST /api/daily-10/attempt with { action: 'opt-in', date, displayName }
 * toggles the leaderboard display name for an existing attempt.
 */
export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json();
    const email = await getRequestUserEmail(req);
    const date = String(body.date || todayDhaka());

    if (!isValidDateStr(date)) {
      return NextResponse.json({ success: false, error: 'Invalid date' }, { status: 400 });
    }

    // --- save in-progress draft for resume ---
    if (body.action === 'save_progress') {
      if (!email) {
        return NextResponse.json({ success: true, saved: false });
      }
      const answersMap = body.answers && typeof body.answers === 'object' ? body.answers : {};
      const current = Math.max(0, Math.min(20, parseInt(String(body.current || 0), 10) || 0));
      const timeSeconds = Math.max(0, Math.min(86400, parseInt(String(body.timeSeconds || 0), 10) || 0));
      await UserProfile.updateOne(
        { email },
        {
          $set: {
            daily10Draft: { date, answers: answersMap, current, timeSeconds, updatedAt: new Date() },
          },
        }
      );
      return NextResponse.json({ success: true, saved: true });
    }

    // --- leaderboard opt-in ---
    if (body.action === 'opt-in') {
      if (!email) {
        return NextResponse.json({ success: false, error: 'User login required' }, { status: 401 });
      }
      const attempt = await ChallengeAttempt.findOne({ userEmail: email, date });
      if (!attempt) {
        return NextResponse.json({ success: false, error: 'Attempt not found' }, { status: 404 });
      }
      attempt.displayName = String(body.displayName || '').slice(0, 40).trim();
      await attempt.save();
      return NextResponse.json({ success: true, displayName: attempt.displayName });
    }

    // --- score an attempt ---
    const challenge = await getOrCreateDailyChallenge(date);
    const questionIds: string[] = ((challenge as any)?.questionIds || []).filter(Boolean);
    if (questionIds.length === 0) {
      return NextResponse.json({ success: false, error: 'No questions for this date' }, { status: 404 });
    }

    const submitted: any[] = Array.isArray(body.answers) ? body.answers : [];
    const docs = await QuestionBankItem.find({
      sourceId: { $in: questionIds },
      isPublished: true,
    }).lean();
    const byId = new Map((docs as any[]).map((d) => [d.sourceId, d]));

    const answers = questionIds.map((sourceId) => {
      const q: any = byId.get(sourceId);
      const given = submitted.find((a) => a && a.sourceId === sourceId);
      const selectedIndex = Number.isInteger(given?.selectedIndex) ? given.selectedIndex : -1;
      const isCorrect = Boolean(q) && selectedIndex === q.answerIndex;
      return { sourceId, selectedIndex, isCorrect };
    });

    const score = answers.filter((a) => a.isCorrect).length;
    const total = questionIds.length;
    const timeSeconds = Math.max(0, Math.min(86400, parseInt(String(body.timeSeconds || 0), 10) || 0));
    const review = await buildReview(questionIds, answers);

    if (!email) {
      return NextResponse.json({
        success: true,
        saved: false,
        score,
        total,
        timeSeconds,
        review,
        streak: null,
      });
    }

    const existing = await ChallengeAttempt.findOne({ userEmail: email, date });
    if (existing) {
      const profile = await UserProfile.findOne({ email }).lean();
      return NextResponse.json({
        success: true,
        saved: true,
        alreadyAttempted: true,
        score: existing.score,
        total: existing.total,
        timeSeconds: existing.timeSeconds,
        review: await buildReview(questionIds, existing.answers as any),
        streak: (profile as any)?.daily10Streak || 0,
      });
    }

    await ChallengeAttempt.create({ userEmail: email, date, answers, score, total, timeSeconds });

    // Unified progress: one Attempt per question + wrong answers into the
    // SM-2 mistake queue (due tomorrow).
    await recordAttempts(
      email,
      'daily10',
      answers.map((a) => {
        const q: any = byId.get(a.sourceId);
        return {
          questionSourceId: a.sourceId,
          subject: q?.subjectCanonical,
          topic: q?.topicCanonical || q?.topic,
          isCorrect: a.isCorrect,
        };
      })
    );
    for (const a of answers) {
      if (a.isCorrect) continue;
      const q: any = byId.get(a.sourceId);
      if (!q) continue;
      await addMistakeToVault({
        email,
        question: q.question,
        correctMeaning: q.correctAnswer,
        userFailedAnswer: q.options?.[a.selectedIndex] || '',
        exam: q.category || 'bcs',
        itemType: 'mcq',
        questionSourceId: a.sourceId,
        subject: q.subjectCanonical,
        topic: q.topicCanonical || q.topic,
      });
    }

    // Streak: respects existing 1/week streak freeze rule across Daily-10 + UserProgress.
    const profile = await UserProfile.findOne({ email }).lean();
    const last = (profile as any)?.lastDaily10Date || '';
    const current = (profile as any)?.daily10Streak || 0;
    const currentWeek = dhakaWeekKey(new Date(`${date}T12:00:00+06:00`));
    const canUseFreeze =
      last === addDays(date, -2) &&
      current >= 1 &&
      (profile as any)?.streakFreezeWeek !== currentWeek;

    const nextStreak =
      last === addDays(date, -1) || canUseFreeze
        ? current + 1
        : last === date
          ? current
          : 1;

    await UserProfile.findOneAndUpdate(
      { email },
      { $set: { daily10Streak: nextStreak, lastDaily10Date: date, daily10Draft: null } },
      { upsert: true }
    );

    const xpResult = await recordUserActivityStreakAndXp({
      userEmail: email,
      xpEarned: 20 + score * 2,
      dateStr: date,
    }).catch(() => null);

    return NextResponse.json({
      success: true,
      saved: true,
      alreadyAttempted: false,
      score,
      total,
      timeSeconds,
      review,
      streak: Math.max(nextStreak, xpResult?.streak || 0),
      freezeUsed: Boolean(canUseFreeze || xpResult?.freezeUsed),
    });
  } catch (error: any) {
    console.error('POST /api/daily-10/attempt error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
