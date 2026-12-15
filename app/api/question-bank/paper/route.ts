import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import QuestionBankItem from '../../../../lib/models/QuestionBank';

/**
 * Full previous-year paper in original question order.
 * GET /api/question-bank/paper?exam=36th%20BCS%20Preliminary&year=2016
 * Only published, cross-checked, non-cancelled questions are returned.
 */
export async function GET(req: NextRequest) {
  try {
    await connectDb();

    const { searchParams } = new URL(req.url);
    const exam = (searchParams.get('exam') || '').trim();
    const year = searchParams.get('year') || '';

    if (!exam || !year || !Number.isInteger(Number(year))) {
      return NextResponse.json(
        { success: false, error: 'exam and year required' },
        { status: 400 }
      );
    }

    const questions = await QuestionBankItem.find({
      isPublished: true,
      verified: 'cross-checked',
      exam,
      year: Number(year),
      stale: { $ne: true },
    }).lean();

    // Original paper order: numeric suffix of the id (bcs-36-2016-q018 -> 18)
    const orderOf = (q: any) => {
      const m = String(q.sourceId || '').match(/-q(\d+)$/);
      return m ? Number(m[1]) : Number.MAX_SAFE_INTEGER;
    };
    questions.sort((a: any, b: any) => orderOf(a) - orderOf(b));

    return NextResponse.json({
      success: true,
      exam,
      year: Number(year),
      count: questions.length,
      questions,
    });
  } catch (error: any) {
    console.error('GET /api/question-bank/paper error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
