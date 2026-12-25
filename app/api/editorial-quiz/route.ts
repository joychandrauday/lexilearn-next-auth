import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import EditorialQuiz from '@/lib/models/EditorialQuiz';
import EditorialQuizAttempt from '@/lib/models/EditorialQuizAttempt';
import { getRequestUserEmail } from '@/lib/request-user';
import { isValidDateStr } from '@/lib/date-dhaka';
import { attachDeviceCookie, resolveDeviceToken } from '@/lib/live-mock';

export const dynamic = 'force-dynamic';

function scoreAttempt(questions: any[], answers: number[]) {
  let score = 0;
  const review = questions.map((q, idx) => {
    const selectedIndex = Number.isInteger(answers[idx]) ? answers[idx] : -1;
    const isCorrect = selectedIndex === q.correctIndex;
    if (isCorrect) score += 1;
    return {
      id: q.id,
      question: q.question,
      options: q.options,
      selectedIndex,
      correctIndex: q.correctIndex,
      isCorrect,
      explanation: q.explanation,
      sourceStat: q.sourceStat || '',
    };
  });
  return { score, total: questions.length, review };
}

export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const now = new Date();
    const dateParam = (new URL(req.url).searchParams.get('date') || '').trim();
    const email = await getRequestUserEmail(req);
    const { token: deviceToken, isNew } = resolveDeviceToken(req);

    if (dateParam && !isValidDateStr(dateParam)) {
      return NextResponse.json({ success: false, error: 'Invalid date' }, { status: 400 });
    }

    const recentDocs = (await EditorialQuiz.find({ status: 'published' })
      .select('date title unlockAt')
      .sort({ date: -1 })
      .limit(10)
      .lean()) as any[];

    const quiz: any = dateParam
      ? await EditorialQuiz.findOne({ date: dateParam, status: 'published' }).lean()
      : recentDocs.length > 0
        ? await EditorialQuiz.findOne({ date: recentDocs[0].date, status: 'published' }).lean()
        : null;

    if (!quiz) {
      const res = NextResponse.json({
        success: true,
        serverNow: now.toISOString(),
        quiz: null,
        dates: recentDocs.map((d) => ({ date: d.date, title: d.title })),
      });
      return attachDeviceCookie(res, deviceToken, isNew);
    }

    const unlockAt = new Date(quiz.unlockAt);
    const answersUnlocked = now.getTime() >= unlockAt.getTime();

    const or: Record<string, unknown>[] = [];
    if (email) or.push({ userEmail: email });
    if (deviceToken) or.push({ deviceToken });
    const attempt: any =
      or.length > 0
        ? await EditorialQuizAttempt.findOne({ date: quiz.date, $or: or }).lean()
        : null;

    const questions = (quiz.questions || []).map((q: any) => ({
      id: q.id,
      question: q.question,
      options: q.options,
      ...(answersUnlocked
        ? {
            correctIndex: q.correctIndex,
            explanation: q.explanation,
            sourceStat: q.sourceStat || '',
          }
        : {}),
    }));

    const scored =
      answersUnlocked && attempt
        ? scoreAttempt(quiz.questions || [], attempt.answers || [])
        : null;

    const res = NextResponse.json({
      success: true,
      serverNow: now.toISOString(),
      dates: recentDocs.map((d) => ({ date: d.date, title: d.title })),
      quiz: {
        date: quiz.date,
        title: quiz.title,
        sourceTitle: quiz.sourceTitle || '',
        sourceName: quiz.sourceName || '',
        sourceUrl: quiz.sourceUrl || '',
        unlockAt: unlockAt.toISOString(),
        answersUnlocked,
        questions,
      },
      attempt: attempt
        ? {
            answers: attempt.answers,
            submittedAt: new Date(attempt.submittedAt).toISOString(),
            ...(scored || {}),
          }
        : null,
    });
    return attachDeviceCookie(res, deviceToken, isNew);
  } catch (err: any) {
    console.error('GET /api/editorial-quiz error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const date = String(body.date || '').trim();
    const answersRaw = Array.isArray(body.answers) ? body.answers : [];

    if (!isValidDateStr(date)) {
      return NextResponse.json({ success: false, error: 'date required' }, { status: 400 });
    }

    const quiz: any = await EditorialQuiz.findOne({ date, status: 'published' }).lean();
    if (!quiz) {
      return NextResponse.json({ success: false, error: 'কুইজটি পাওয়া যায়নি' }, { status: 404 });
    }

    const normalizedAnswers = (quiz.questions || []).map((_: any, i: number) => {
      const val = Number(answersRaw[i]);
      return Number.isInteger(val) && val >= 0 && val <= 3 ? val : -1;
    });

    const email = await getRequestUserEmail(req);
    const { token: deviceToken, isNew } = resolveDeviceToken(req);

    const filter = email ? { date, userEmail: email } : { date, deviceToken };
    const saved = await EditorialQuizAttempt.findOneAndUpdate(
      filter,
      {
        $set: {
          userEmail: email || null,
          deviceToken,
          answers: normalizedAnswers,
          submittedAt: new Date(),
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();

    const now = new Date();
    const unlockAt = new Date(quiz.unlockAt);
    const answersUnlocked = now.getTime() >= unlockAt.getTime();
    const scored = answersUnlocked
      ? scoreAttempt(quiz.questions || [], normalizedAnswers)
      : null;

    const res = NextResponse.json({
      success: true,
      answersUnlocked,
      unlockAt: unlockAt.toISOString(),
      attempt: {
        answers: saved.answers,
        submittedAt: new Date(saved.submittedAt).toISOString(),
        ...(scored || {}),
      },
      message: answersUnlocked
        ? 'আপনার উত্তর যাচাই সম্পন্ন হয়েছে!'
        : 'আপনার উত্তর সংরক্ষণ করা হয়েছে — আগামীকাল সকাল ৬:০০টায় সঠিক উত্তর ও ব্যাখ্যা আনলক হবে।',
    });
    return attachDeviceCookie(res, deviceToken, isNew);
  } catch (err: any) {
    console.error('POST /api/editorial-quiz error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}
