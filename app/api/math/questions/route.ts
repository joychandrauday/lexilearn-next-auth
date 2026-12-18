import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import MathProblem from '../../../../lib/models/MathProblem';
import MistakeVault from '../../../../lib/models/MistakeVault';
import { queryMathProblems } from '../../../../lib/math/get-math-initial-data';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const data = await queryMathProblems({
      stream: searchParams.get('stream') || 'bank',
      category: searchParams.get('category') || 'all',
      topic: searchParams.get('topic') || 'all',
      tier: searchParams.get('tier') || 'all',
      difficulty: searchParams.get('difficulty') || 'all',
      examTag: searchParams.get('examTag') || 'all',
      search: searchParams.get('search') || '',
      page: parseInt(searchParams.get('page') || '1', 10),
      limit: parseInt(searchParams.get('limit') || '10', 10),
    });

    return NextResponse.json({
      success: true,
      ...data,
    });
  } catch (error: any) {
    console.error('GET /api/math/questions error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json();
    const { problemId, isCorrect, userEmail, selectedAnswer } = body;

    if (!problemId) {
      return NextResponse.json({ success: false, error: 'Problem ID is required' }, { status: 400 });
    }

    // Update problem stats
    const updateQuery: any = { $inc: { solvedCount: 1 } };
    if (isCorrect) {
      updateQuery.$inc.correctCount = 1;
    }

    const problem = await MathProblem.findByIdAndUpdate(problemId, updateQuery, { new: true });

    // If incorrect and user is authenticated, register to MistakeVault
    if (!isCorrect && userEmail && problem) {
      try {
        const mistakeKey = `math_${problem._id.toString()}`;
        await MistakeVault.findOneAndUpdate(
          { userEmail, sourceId: mistakeKey },
          {
            $set: {
              userEmail,
              sourceId: mistakeKey,
              sourceType: 'math',
              question: problem.question,
              options: problem.options,
              correctAnswer: problem.correctAnswer,
              userAnswer: selectedAnswer || '',
              explanation: problem.shortcutSolution || problem.detailedSolution,
              topic: `${problem.stream.toUpperCase()} - ${problem.topic}`,
              subject: 'math',
              lastReviewedAt: new Date(),
            },
            $inc: { mistakeCount: 1 },
          },
          { upsert: true, new: true }
        );
      } catch (vaultError) {
        console.warn('Could not save to MistakeVault:', vaultError);
      }
    }

    return NextResponse.json({ success: true, problem });
  } catch (error: any) {
    console.error('POST /api/math/questions error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
