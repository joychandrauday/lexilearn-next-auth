import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import WeeklyWrittenPrompt from '@/lib/models/WeeklyWrittenPrompt';
import WeeklyWrittenSubmission from '@/lib/models/WeeklyWrittenSubmission';
import { getRequestUserEmail } from '@/lib/request-user';
import { isValidDateStr } from '@/lib/date-dhaka';

export const dynamic = 'force-dynamic';

function countWords(text: string): number {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

/**
 * GET /api/focus-writing/weekly?weekKey=YYYY-MM-DD
 * Returns published weekly prompt WITHOUT modelAnswer unless already submitted.
 * Logged-in users also receive their past submission history.
 */
export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const sp = new URL(req.url).searchParams;
    const weekKeyParam = (sp.get('weekKey') || '').trim();
    const email = await getRequestUserEmail(req);

    if (weekKeyParam && !isValidDateStr(weekKeyParam)) {
      return NextResponse.json({ success: false, error: 'Invalid weekKey' }, { status: 400 });
    }

    const prompt: any = weekKeyParam
      ? await WeeklyWrittenPrompt.findOne({ weekKey: weekKeyParam, status: 'published' }).lean()
      : await WeeklyWrittenPrompt.findOne({ status: 'published' }).sort({ weekKey: -1 }).lean();

    let submission: any = null;
    let history: any[] = [];

    if (email) {
      const [sub, hist] = await Promise.all([
        prompt
          ? WeeklyWrittenSubmission.findOne({
              userEmail: email,
              weekKey: prompt.weekKey,
            }).lean()
          : Promise.resolve(null),
        WeeklyWrittenSubmission.find({ userEmail: email })
          .select('weekKey promptTitle wordCount timeSpentSeconds selfTotalScore submittedAt')
          .sort({ weekKey: -1 })
          .limit(12)
          .lean(),
      ]);
      submission = sub;
      history = hist;
    }

    if (!prompt) {
      return NextResponse.json({
        success: true,
        guest: !email,
        prompt: null,
        submission: null,
        history,
      });
    }

    const unlocked = Boolean(submission);

    return NextResponse.json({
      success: true,
      guest: !email,
      prompt: {
        id: String(prompt._id),
        weekKey: prompt.weekKey,
        title: prompt.title,
        promptBn: prompt.promptBn,
        examTrack: prompt.examTrack,
        durationMinutes: prompt.durationMinutes,
        wordTarget: prompt.wordTarget,
        rubricItems: prompt.rubricItems || [],
        modelAnswer: unlocked ? prompt.modelAnswer : null,
      },
      submission,
      history,
    });
  } catch (err: any) {
    console.error('GET /api/focus-writing/weekly error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/focus-writing/weekly
 * Submit written response (or timer-expired unlock) -> returns modelAnswer + rubric.
 * Logged-in submissions persist to history; guests see modelAnswer & rubric generously.
 */
export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const weekKey = String(body.weekKey || '').trim();
    const responseText = String(body.responseText || '');
    const timeSpentSeconds = Math.max(0, Math.floor(Number(body.timeSpentSeconds) || 0));
    const timeExpired = Boolean(body.timeExpired);

    if (!isValidDateStr(weekKey)) {
      return NextResponse.json({ success: false, error: 'weekKey required' }, { status: 400 });
    }

    const prompt: any = await WeeklyWrittenPrompt.findOne({ weekKey, status: 'published' }).lean();
    if (!prompt) {
      return NextResponse.json({ success: false, error: 'টপিকটি পাওয়া যায়নি' }, { status: 404 });
    }

    if (!timeExpired && responseText.trim().length < 20) {
      return NextResponse.json(
        { success: false, error: 'জমা দিতে অন্তত ২০ অক্ষরের উত্তর লিখুন (অথবা সময় শেষ হওয়া পর্যন্ত অপেক্ষা করুন)' },
        { status: 400 }
      );
    }

    const wordCount = countWords(responseText);
    const email = await getRequestUserEmail(req);

    if (!email) {
      return NextResponse.json({
        success: true,
        savedToHistory: false,
        modelAnswer: prompt.modelAnswer,
        rubricItems: prompt.rubricItems || [],
        wordCount,
        timeSpentSeconds,
        timeExpired,
      });
    }

    const initialSelfCheck = (prompt.rubricItems || []).map((r: any) => ({
      rubricId: r.id,
      checked: false,
      score: 0,
    }));

    const submission = await WeeklyWrittenSubmission.findOneAndUpdate(
      { userEmail: email, weekKey },
      {
        $set: {
          promptId: prompt._id,
          promptTitle: prompt.title,
          responseText,
          wordCount,
          timeSpentSeconds,
          timeExpired,
          submittedAt: new Date(),
        },
        $setOnInsert: {
          selfCheck: initialSelfCheck,
          selfTotalScore: 0,
        },
      },
      { upsert: true, new: true, setDefaultsOnInsert: true }
    ).lean();

    const history = await WeeklyWrittenSubmission.find({ userEmail: email })
      .select('weekKey promptTitle wordCount timeSpentSeconds selfTotalScore submittedAt')
      .sort({ weekKey: -1 })
      .limit(12)
      .lean();

    return NextResponse.json({
      success: true,
      savedToHistory: true,
      modelAnswer: prompt.modelAnswer,
      rubricItems: prompt.rubricItems || [],
      submission,
      history,
    });
  } catch (err: any) {
    console.error('POST /api/focus-writing/weekly error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}

/**
 * PATCH /api/focus-writing/weekly
 * Persist self-check rubric scores for logged-in user.
 */
export async function PATCH(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json(
        { success: false, error: 'রুব্রিক স্কোর সংরক্ষণ করতে লগইন করুন' },
        { status: 401 }
      );
    }

    await connectDb();
    const body = await req.json().catch(() => ({}));
    const weekKey = String(body.weekKey || '').trim();
    const selfCheckRaw = Array.isArray(body.selfCheck) ? body.selfCheck : [];

    if (!isValidDateStr(weekKey)) {
      return NextResponse.json({ success: false, error: 'weekKey required' }, { status: 400 });
    }

    const prompt: any = await WeeklyWrittenPrompt.findOne({ weekKey }).lean();
    if (!prompt) {
      return NextResponse.json({ success: false, error: 'টপিকটি পাওয়া যায়নি' }, { status: 404 });
    }

    const maxById = new Map<string, number>(
      (prompt.rubricItems || []).map((r: any) => [r.id, Number(r.maxScore) || 5])
    );

    const selfCheck = selfCheckRaw
      .filter((item: any) => maxById.has(String(item?.rubricId || '')))
      .map((item: any) => {
        const rubricId = String(item.rubricId);
        const max = maxById.get(rubricId) || 5;
        const checked = Boolean(item.checked);
        const rawScore = Number(item.score);
        const score = checked
          ? Number.isFinite(rawScore)
            ? Math.max(0, Math.min(max, rawScore))
            : max
          : 0;
        return { rubricId, checked, score };
      });

    const selfTotalScore = selfCheck.reduce((acc, s) => acc + s.score, 0);

    const updated = await WeeklyWrittenSubmission.findOneAndUpdate(
      { userEmail: email, weekKey },
      { $set: { selfCheck, selfTotalScore } },
      { new: true }
    ).lean();

    if (!updated) {
      return NextResponse.json({ success: false, error: 'আগে উত্তর জমা দিন' }, { status: 404 });
    }

    const history = await WeeklyWrittenSubmission.find({ userEmail: email })
      .select('weekKey promptTitle wordCount timeSpentSeconds selfTotalScore submittedAt')
      .sort({ weekKey: -1 })
      .limit(12)
      .lean();

    return NextResponse.json({
      success: true,
      submission: updated,
      history,
    });
  } catch (err: any) {
    console.error('PATCH /api/focus-writing/weekly error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}
