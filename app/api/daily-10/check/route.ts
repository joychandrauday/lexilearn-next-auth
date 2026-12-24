import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import QuestionBankItem from '../../../../lib/models/QuestionBank';
import { getOrCreateDailyChallenge } from '../../../../lib/daily-10';
import { isValidDateStr, todayDhaka } from '../../../../lib/date-dhaka';

/**
 * POST /api/daily-10/check
 * body: { date, sourceId, selectedIndex }
 * Returns instant feedback + explanation for a single Daily-10 question.
 */
export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const date = String(body.date || todayDhaka());
    const sourceId = String(body.sourceId || '').trim();
    const selectedIndex = Number(body.selectedIndex);

    if (!isValidDateStr(date) || !sourceId || !Number.isInteger(selectedIndex)) {
      return NextResponse.json({ success: false, error: 'Invalid input' }, { status: 400 });
    }

    const challenge: any = await getOrCreateDailyChallenge(date);
    const allowedIds: string[] = challenge?.questionIds || [];
    if (!allowedIds.includes(sourceId)) {
      return NextResponse.json({ success: false, error: 'Question not in challenge' }, { status: 404 });
    }

    const q: any = await QuestionBankItem.findOne({ sourceId, isPublished: true })
      .select('answerIndex options correctAnswer explanationBn explanation')
      .lean();
    if (!q) {
      return NextResponse.json({ success: false, error: 'Question not found' }, { status: 404 });
    }

    const correctIndex = Number(q.answerIndex);
    const isCorrect = selectedIndex === correctIndex;
    const correctAnswer =
      (Array.isArray(q.options) && q.options[correctIndex]) || q.correctAnswer || '';
    const explanation = String(q.explanationBn || q.explanation || '').trim();

    if (!explanation) {
      console.warn(`[daily10] missing explanation for sourceId=${sourceId}`);
    }

    return NextResponse.json({
      success: true,
      isCorrect,
      correctIndex,
      correctAnswer,
      explanation,
    });
  } catch (error: any) {
    console.error('POST /api/daily-10/check error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
