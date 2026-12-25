import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDb } from '@/lib/db';
import LiveMock from '@/lib/models/LiveMock';
import QuestionBankItem from '@/lib/models/QuestionBank';
import { getRequestUserEmail } from '@/lib/request-user';
import {
  attachDeviceCookie,
  buildLiveReview,
  computeLiveMerit,
  findParticipantAttempt,
  resolveDeviceToken,
} from '@/lib/live-mock';
import { recordAttempts } from '@/lib/attempts';
import { addMistakeToVault } from '@/lib/mistakes';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const mockId = String(body.mockId || '').trim();
    const answersRaw = Array.isArray(body.answers) ? body.answers : [];

    if (!mongoose.isValidObjectId(mockId)) {
      return NextResponse.json({ success: false, error: 'অবৈধ পরীক্ষা আইডি' }, { status: 400 });
    }

    const mock = await LiveMock.findOne({ _id: mockId, status: 'published' }).lean();
    if (!mock) {
      return NextResponse.json({ success: false, error: 'পরীক্ষাটি পাওয়া যায়নি' }, { status: 404 });
    }

    const email = await getRequestUserEmail(req);
    const { token: deviceToken, isNew: isNewDevice } = resolveDeviceToken(req);

    const attempt = await findParticipantAttempt(mock._id, email, deviceToken);
    if (!attempt || attempt.status === 'joined' || !attempt.questionOrder?.length) {
      const res = NextResponse.json(
        { success: false, error: 'আগে পরীক্ষা শুরু করুন' },
        { status: 400 }
      );
      return attachDeviceCookie(res, deviceToken, isNewDevice);
    }

    if (attempt.status === 'submitted') {
      const [review, merit] = await Promise.all([
        buildLiveReview(attempt.questionOrder, attempt.answers),
        computeLiveMerit(mock._id, String(attempt._id)),
      ]);
      const res = NextResponse.json({
        success: true,
        alreadySubmitted: true,
        result: {
          correct: attempt.correct,
          wrong: attempt.wrong,
          blank: attempt.blank,
          netScore: attempt.netScore,
          timeSeconds: attempt.timeSeconds,
          isLateJoin: attempt.isLateJoin,
          meritOptIn: attempt.meritOptIn,
          displayName: attempt.displayName,
          review,
        },
        merit,
      });
      return attachDeviceCookie(res, deviceToken, isNewDevice);
    }

    const now = new Date();
    const endsAt = new Date(mock.endsAt);
    // Allow 15s network grace after endsAt for auto-submit payloads in flight.
    const effectiveEnd = new Date(Math.min(now.getTime(), endsAt.getTime()));
    const startedAt = attempt.startedAt ? new Date(attempt.startedAt) : now;
    const timeSeconds = Math.max(
      1,
      Math.min(
        mock.durationMinutes * 60,
        Math.floor((effectiveEnd.getTime() - startedAt.getTime()) / 1000)
      )
    );

    const answersMap = new Map<string, number>();
    for (const a of answersRaw) {
      if (a?.sourceId && Number.isInteger(a.selectedIndex)) {
        answersMap.set(String(a.sourceId), a.selectedIndex);
      }
    }

    const docs = (await QuestionBankItem.find({
      sourceId: { $in: attempt.questionOrder },
    }).lean()) as any[];
    const docById = new Map(docs.map((d) => [d.sourceId, d]));

    let correct = 0;
    let wrong = 0;
    let blank = 0;
    const normalizedAnswers: Array<{ sourceId: string; selectedIndex: number }> = [];
    const attemptLogs: Array<{
      questionSourceId: string;
      subject: string;
      topic: string;
      isCorrect: boolean;
    }> = [];

    for (const sourceId of attempt.questionOrder) {
      const doc = docById.get(sourceId);
      const selectedIndex = answersMap.has(sourceId) ? answersMap.get(sourceId)! : -1;
      normalizedAnswers.push({ sourceId, selectedIndex });

      if (!doc || selectedIndex < 0 || selectedIndex >= (doc.options?.length || 0)) {
        blank += 1;
        continue;
      }

      const correctIndex =
        doc.answerIndex >= 0 ? doc.answerIndex : doc.options.indexOf(doc.correctAnswer);
      const isCorrect = selectedIndex === correctIndex;
      if (isCorrect) correct += 1;
      else wrong += 1;

      attemptLogs.push({
        questionSourceId: sourceId,
        subject: doc.subjectCanonical || '',
        topic: doc.topicCanonical || doc.topic || '',
        isCorrect,
      });

      if (email && !isCorrect) {
        await addMistakeToVault({
          email,
          question: doc.question,
          correctMeaning: `${doc.correctAnswer}${
            doc.explanationBn || doc.explanation ? ` — ${doc.explanationBn || doc.explanation}` : ''
          }`,
          userFailedAnswer: doc.options[selectedIndex] || '',
          exam: doc.category || mock.examTrack,
          itemType: 'mcq',
          questionSourceId: sourceId,
          subject: doc.subjectCanonical || '',
          topic: doc.topicCanonical || doc.topic || '',
        }).catch(() => {});
      }
    }

    const netScore = Math.round((correct - wrong * mock.negativeMark) * 100) / 100;

    attempt.answers = normalizedAnswers;
    attempt.correct = correct;
    attempt.wrong = wrong;
    attempt.blank = blank;
    attempt.netScore = netScore;
    attempt.timeSeconds = timeSeconds;
    attempt.submittedAt = now;
    attempt.status = 'submitted';
    await attempt.save();

    if (email && attemptLogs.length > 0) {
      await recordAttempts(email, 'live', attemptLogs);
    }

    const [review, merit] = await Promise.all([
      buildLiveReview(attempt.questionOrder, normalizedAnswers),
      computeLiveMerit(mock._id, String(attempt._id)),
    ]);

    const res = NextResponse.json({
      success: true,
      alreadySubmitted: false,
      savedToProfile: Boolean(email),
      result: {
        correct,
        wrong,
        blank,
        netScore,
        timeSeconds,
        isLateJoin: attempt.isLateJoin,
        meritOptIn: attempt.meritOptIn,
        displayName: attempt.displayName,
        review,
      },
      merit,
    });
    return attachDeviceCookie(res, deviceToken, isNewDevice);
  } catch (err: any) {
    console.error('POST /api/live/submit error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}
