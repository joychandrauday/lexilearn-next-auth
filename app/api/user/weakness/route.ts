import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import Attempt from '../../../../lib/models/Attempt';
import MistakeVault from '../../../../lib/models/MistakeVault';
import { getRequestUserEmail } from '../../../../lib/request-user';
import { getTopicLabelBn } from '../../../../lib/question-bank-taxonomy';

/**
 * GET /api/user/weakness
 * Per-topic accuracy (min 5 attempts) -> weakest 5, due SM-2 count, overall accuracy.
 */
export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json({ success: false, error: 'User login required' }, { status: 401 });
    }

    const now = new Date();
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);

    const [byTopic, totalAttempts, correctAttempts, dueCount, last7] = await Promise.all([
      Attempt.aggregate([
        { $match: { userEmail: email, topic: { $nin: ['', null] } } },
        {
          $group: {
            _id: '$topic',
            total: { $sum: 1 },
            correct: { $sum: { $cond: ['$isCorrect', 1, 0] } },
          },
        },
        { $match: { total: { $gte: 5 } } },
        { $addFields: { accuracy: { $divide: ['$correct', '$total'] } } },
        { $sort: { accuracy: 1, total: -1 } },
        { $limit: 5 },
      ]),
      Attempt.countDocuments({ userEmail: email }),
      Attempt.countDocuments({ userEmail: email, isCorrect: true }),
      MistakeVault.countDocuments({
        userEmail: email,
        isResolved: false,
        $or: [
          { 'sm2.dueDate': { $lte: now } },
          { sm2: { $exists: false } },
          { 'sm2.dueDate': null },
        ],
      }),
      Attempt.countDocuments({ userEmail: email, answeredAt: { $gte: sevenDaysAgo } }),
    ]);

    return NextResponse.json({
      success: true,
      weakTopics: (byTopic as any[]).map((t) => ({
        topic: t._id,
        labelBn: getTopicLabelBn(t._id),
        total: t.total,
        correct: t.correct,
        accuracy: Math.round(t.accuracy * 100),
      })),
      dueCount,
      totalAttempts,
      overallAccuracy: totalAttempts ? Math.round((correctAttempts / totalAttempts) * 100) : 0,
      last7DaysAttempts: last7,
    });
  } catch (error: any) {
    console.error('GET /api/user/weakness error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
