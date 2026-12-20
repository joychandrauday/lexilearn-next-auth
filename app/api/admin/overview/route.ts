import { NextRequest } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import SubscriberLead from '@/lib/models/SubscriberLead';
import NewsletterSubscriber from '@/lib/models/NewsletterSubscriber';
import ChallengeAttempt from '@/lib/models/ChallengeAttempt';
import FeedPost from '@/lib/models/FeedPost';
import Word from '@/lib/models/Word';
import FeedbackRequest from '@/lib/models/FeedbackRequest';
import { apiOk, authorizeAdmin } from '@/lib/admin/api-guard';
import { todayDhaka } from '@/lib/date-dhaka';

export const runtime = 'nodejs';

function dhakaDayStart(dateStr: string): Date {
  return new Date(`${dateStr}T00:00:00+06:00`);
}

/** GET /api/admin/overview - live operational KPIs (no invented numbers). */
export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  const today = todayDhaka();
  const start = dhakaDayStart(today);
  const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);

  const [users, leads, subscribers, attemptsToday, postsToday, pendingFeedback, pendingFeed, pendingWords, wordsWithPendingTags] =
    await Promise.all([
      UserProfile.countDocuments({}),
      SubscriberLead.countDocuments({}),
      NewsletterSubscriber.countDocuments({ status: 'active' }),
      ChallengeAttempt.find({ date: today }).select('score total').lean(),
      FeedPost.countDocuments({ createdAt: { $gte: start, $lt: end } }),
      FeedbackRequest.countDocuments({ status: { $in: ['new', 'reviewing'] } }),
      FeedPost.countDocuments({ status: 'pending' }),
      Word.countDocuments({ status: 'pending' }),
      Word.countDocuments({ pendingExamTags: { $exists: true, $ne: [] } }),
    ]);

  const [signups, daily10Trend] = await Promise.all([
    UserProfile.aggregate([
      { $match: { createdAt: { $gte: new Date(Date.now() - 13 * 24 * 60 * 60 * 1000) } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Dhaka' } },
          n: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    ChallengeAttempt.aggregate([
      { $match: { createdAt: { $gte: new Date(Date.now() - 13 * 24 * 60 * 60 * 1000) } } },
      { $group: { _id: '$date', n: { $sum: 1 }, avgScore: { $avg: '$score' } } },
      { $sort: { _id: 1 } },
    ]),
  ]);

  const attempts = attemptsToday as any[];
  const avgScore = attempts.length
    ? Math.round((attempts.reduce((sum, a) => sum + Number(a.score || 0), 0) / attempts.length) * 10) / 10
    : null;

  return apiOk({
    date: today,
    users,
    subscriberLeads: leads,
    newsletterSubscribers: subscribers,
    daily10: { date: today, completions: attempts.length, avgScore },
    feedPostsToday: postsToday,
    pendingFeedback,
    pendingContributions: {
      total: pendingFeed + pendingWords + wordsWithPendingTags,
      feedPosts: pendingFeed,
      words: pendingWords,
      examTags: wordsWithPendingTags,
    },
    signupsTrend: (signups as any[]).map((r) => ({ date: r._id, count: r.n })),
    daily10Trend: (daily10Trend as any[]).map((r) => ({
      date: r._id,
      completions: r.n,
      avgScore: Math.round((r.avgScore || 0) * 10) / 10,
    })),
  });
}
