import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import QuestionBankItem from '../../../../lib/models/QuestionBank';
import { publishableFilter } from '../../../../lib/prepare/queries';
import { getRequestUserEmail } from '../../../../lib/request-user';
import { recordAttempt } from '../../../../lib/attempts';
import { addMistakeToVault } from '../../../../lib/mistakes';

export const dynamic = 'force-dynamic';

/**
 * POST /api/tests/check  { sourceId, selectedIndex }
 * Server-side single-question check (instant feedback + topic-hub reveal).
 * selectedIndex = -1 means "উত্তর দেখো" (reveal only, nothing recorded).
 * Answers are never sent to the client before this explicit check.
 */
export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const sourceId = String(body.sourceId || '');
    const selectedIndex = Number(body.selectedIndex);
    if (!sourceId || !Number.isInteger(selectedIndex)) {
      return NextResponse.json({ success: false, error: 'sourceId ও selectedIndex দরকার' }, { status: 400 });
    }

    const item: any = await QuestionBankItem.findOne(
      publishableFilter({ sourceId })
    ).lean();
    if (!item) {
      return NextResponse.json({ success: false, error: 'প্রশ্নটি পাওয়া যায়নি' }, { status: 404 });
    }

    const revealOnly = selectedIndex < 0;
    const inRange = !revealOnly && selectedIndex >= 0 && selectedIndex < item.options.length;
    if (!revealOnly && !inRange) {
      return NextResponse.json({ success: false, error: 'ভুল অপশন' }, { status: 400 });
    }

    const answerIndex = item.answerIndex;
    const isCorrect = !revealOnly && (answerIndex >= 0 ? selectedIndex === answerIndex : item.options[selectedIndex] === item.correctAnswer);

    const email = await getRequestUserEmail(req);
    if (email && !revealOnly) {
      await recordAttempt({
        email,
        source: 'prepare-test',
        questionSourceId: item.sourceId,
        subject: item.subjectCanonical,
        topic: item.topicCanonical || item.topic,
        isCorrect,
      });
      if (!isCorrect) {
        await addMistakeToVault({
          email,
          question: item.question,
          correctMeaning: `${item.correctAnswer}${item.explanationBn || item.explanation ? ` — ${item.explanationBn || item.explanation}` : ''}`,
          userFailedAnswer: item.options[selectedIndex],
          exam: item.category || 'bcs',
          itemType: 'mcq',
          questionSourceId: item.sourceId,
          subject: item.subjectCanonical,
          topic: item.topicCanonical || item.topic,
        }).catch(() => {});
      }
    }

    return NextResponse.json({
      success: true,
      isCorrect: revealOnly ? null : isCorrect,
      correctAnswer: item.correctAnswer,
      answerIndex,
      correctIndex: answerIndex >= 0 ? answerIndex : item.options.indexOf(item.correctAnswer),
      explanationBn: item.explanationBn || item.explanation || '',
      isPractice: Boolean(item.isPractice),
      exam: item.isPractice ? null : item.exam,
      year: item.isPractice ? null : item.year,
      examTags: item.isPractice ? [] : item.examTags || [],
    });
  } catch (err: any) {
    console.error('POST /api/tests/check error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}
