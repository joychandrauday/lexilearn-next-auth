import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDb } from '../../../../lib/db';
import QuestionBankItem from '../../../../lib/models/QuestionBank';
import { getRequestUserEmail } from '../../../../lib/request-user';
import { getTopicLabelBn } from '../../../../lib/question-bank-taxonomy';
import { recordAttempt } from '../../../../lib/attempts';
import { addMistakeToVault } from '../../../../lib/mistakes';

/**
 * POST /api/today/attempt
 * body: { questionId: sourceId | _id, selectedOption?: string, selectedIndex?: number }
 * Correctness is always checked server-side; a wrong answer from a logged-in
 * user is added to the Mistake Vault automatically.
 */
export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json();
    const { questionId, selectedOption, selectedIndex } = body || {};

    if (!questionId) {
      return NextResponse.json({ success: false, error: 'questionId required' }, { status: 400 });
    }

    const filter = mongoose.isValidObjectId(questionId)
      ? { _id: questionId }
      : { sourceId: questionId };
    const item = await QuestionBankItem.findOne(filter);
    if (!item || (item.sourceId && !item.isPublished) || item.stale) {
      return NextResponse.json({ success: false, error: 'Question not found' }, { status: 404 });
    }

    const optionIndex = Number.isInteger(selectedIndex)
      ? selectedIndex
      : typeof selectedOption === 'string'
        ? item.options.indexOf(selectedOption)
        : -1;

    if (optionIndex < 0 || optionIndex >= item.options.length) {
      return NextResponse.json(
        { success: false, error: 'selectedOption or selectedIndex required' },
        { status: 400 }
      );
    }

    if (item.answerIndex < 0 && !item.correctAnswer) {
      return NextResponse.json({ success: false, error: 'Question cancelled' }, { status: 400 });
    }

    const isCorrect =
      item.answerIndex >= 0
        ? optionIndex === item.answerIndex
        : item.options[optionIndex] === item.correctAnswer;

    item.solvedCount = (item.solvedCount || 0) + 1;
    if (isCorrect) item.correctCount = (item.correctCount || 0) + 1;
    await item.save();

    const email = await getRequestUserEmail(req);

    await recordAttempt({
      email,
      source: 'today',
      questionSourceId: item.sourceId,
      subject: item.subjectCanonical,
      topic: item.topicCanonical || item.topic,
      isCorrect,
    });

    let savedToMistakes = false;
    if (email && !isCorrect) {
      await addMistakeToVault({
        email,
        question: item.question,
        correctMeaning: item.correctAnswer,
        userFailedAnswer: item.options[optionIndex],
        exam: item.category || 'bcs',
        itemType: 'mcq',
        questionSourceId: item.sourceId,
        subject: item.subjectCanonical,
        topic: item.topicCanonical || item.topic,
      });
      savedToMistakes = true;
    }

    return NextResponse.json({
      success: true,
      isCorrect,
      correctAnswer: item.correctAnswer,
      answerIndex: item.answerIndex,
      topicLabelBn: getTopicLabelBn(item.topicCanonical || item.topic),
      savedToMistakes,
    });
  } catch (error: any) {
    console.error('POST /api/today/attempt error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
