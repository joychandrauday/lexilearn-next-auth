import mongoose from 'mongoose';
import { connectDb } from './db';
import Circular from './models/Circular';
import Attempt from './models/Attempt';
import CategoryTopic from './models/CategoryTopic';
import UserProfile from './models/UserProfile';
import { daysLeftFrom, CIRCULAR_CATEGORY_LABEL_BN, bnDate } from './circulars';
import { PREPARE_TOPICS } from './prepare/taxonomy';

export interface CountdownPlanItem {
  circularId: string;
  titleBn: string;
  organisation: string;
  category: string;
  categoryLabelBn: string;
  prepareSlug: string;
  sourceUrl: string;
  sourceName: string;
  /** Real examDate if announced, else null (never invented). */
  examDateIso: string | null;
  examDateBn: string | null;
  examDaysLeft: number | null;
  /** Real application deadline if present, else null. */
  deadlineIso: string | null;
  deadlineBn: string | null;
  deadlineDaysLeft: number | null;
  /** Effective countdown days (prefers examDaysLeft, else deadlineDaysLeft, else null). */
  countdownDaysLeft: number | null;
  countdownLabelBn: string;
  totalTopics: number;
  completedTopics: number;
  topicsRemaining: number;
  progressPercent: number;
  /** ceil(topicsRemaining / countdownDaysLeft), or null when no real date exists. */
  dailyQuota: number | null;
}

function mapCircularCategoryToPrepare(category?: string): string {
  if (category === 'bcs' || category === 'bank' || category === 'ntrca' || category === 'primary') {
    return category;
  }
  return 'govt';
}

export async function getExamCountdownsForUser(userEmail: string): Promise<{
  followed: CountdownPlanItem[];
  suggested: Array<{
    circularId: string;
    titleBn: string;
    organisation: string;
    categoryLabelBn: string;
    deadlineBn: string | null;
    examDateBn: string | null;
    daysLeft: number | null;
  }>;
  alertOptIn: boolean;
}> {
  await connectDb();
  const cleanEmail = userEmail.toLowerCase().trim();
  const profile: any = await UserProfile.findOne({ email: cleanEmail })
    .select('followedCircularIds circularAlertsOptIn')
    .lean();

  const followedIds: string[] = Array.isArray(profile?.followedCircularIds)
    ? profile.followedCircularIds.filter((id: string) => mongoose.isValidObjectId(id))
    : [];
  const alertOptIn = profile?.circularAlertsOptIn !== false;

  const [followedCirculars, masteredTopicsAgg, suggestedCirculars] = await Promise.all([
    followedIds.length > 0
      ? Circular.find({ _id: { $in: followedIds }, status: { $in: ['open', 'exam', 'result'] } }).lean()
      : Promise.resolve([]),
    Attempt.aggregate([
      { $match: { userEmail: cleanEmail, topic: { $nin: ['', null] } } },
      {
        $group: {
          _id: '$topic',
          total: { $sum: 1 },
          correct: { $sum: { $cond: ['$isCorrect', 1, 0] } },
        },
      },
      {
        $match: {
          total: { $gte: 3 },
          $expr: { $gte: [{ $divide: ['$correct', '$total'] }, 0.6] },
        },
      },
    ]),
    Circular.find({ status: { $in: ['open', 'exam'] }, _id: { $nin: followedIds } })
      .sort({ deadline: 1, examDate: 1 })
      .limit(3)
      .lean(),
  ]);

  const completedTopicsSet = new Set((masteredTopicsAgg as any[]).map((r) => String(r._id)));
  const fallbackTopicCount = PREPARE_TOPICS.length || 105;

  const followed: CountdownPlanItem[] = [];

  for (const c of followedCirculars as any[]) {
    const prepareSlug = mapCircularCategoryToPrepare(c.category);
    const catTopics = (await CategoryTopic.find({ categorySlug: prepareSlug })
      .select('topicKey')
      .lean()) as any[];

    const totalTopics = catTopics.length > 0 ? catTopics.length : fallbackTopicCount;
    const completedTopics =
      catTopics.length > 0
        ? catTopics.filter((ct) => completedTopicsSet.has(ct.topicKey)).length
        : Math.min(totalTopics, completedTopicsSet.size);
    const topicsRemaining = Math.max(0, totalTopics - completedTopics);
    const progressPercent =
      totalTopics > 0 ? Math.min(100, Math.round((completedTopics / totalTopics) * 100)) : 0;

    const examDaysLeft = c.examDate ? daysLeftFrom(c.examDate) : null;
    const deadlineDaysLeft = c.deadline ? daysLeftFrom(c.deadline) : null;

    let countdownDaysLeft: number | null = null;
    let countdownLabelBn = 'তারিখ এখনো ঘোষিত হয়নি';
    if (examDaysLeft !== null) {
      countdownDaysLeft = examDaysLeft;
      countdownLabelBn = 'পরীক্ষার বাকি';
    } else if (deadlineDaysLeft !== null) {
      countdownDaysLeft = deadlineDaysLeft;
      countdownLabelBn = 'আবেদনের শেষ সময় বাকি';
    }

    const dailyQuota =
      countdownDaysLeft === null
        ? null
        : countdownDaysLeft === 0
          ? topicsRemaining
          : Math.ceil(topicsRemaining / countdownDaysLeft);

    followed.push({
      circularId: String(c._id),
      titleBn: c.titleBn,
      organisation: c.organisation,
      category: c.category,
      categoryLabelBn: CIRCULAR_CATEGORY_LABEL_BN[c.category] || 'সরকারি চাকরি',
      prepareSlug,
      sourceUrl: c.sourceUrl,
      sourceName: c.sourceName,
      examDateIso: c.examDate ? new Date(c.examDate).toISOString() : null,
      examDateBn: c.examDate ? bnDate(c.examDate) : null,
      examDaysLeft,
      deadlineIso: c.deadline ? new Date(c.deadline).toISOString() : null,
      deadlineBn: c.deadline ? bnDate(c.deadline) : null,
      deadlineDaysLeft,
      countdownDaysLeft,
      countdownLabelBn,
      totalTopics,
      completedTopics,
      topicsRemaining,
      progressPercent,
      dailyQuota,
    });
  }

  const suggested = (suggestedCirculars as any[]).map((c) => ({
    circularId: String(c._id),
    titleBn: c.titleBn,
    organisation: c.organisation,
    categoryLabelBn: CIRCULAR_CATEGORY_LABEL_BN[c.category] || 'সরকারি চাকরি',
    deadlineBn: c.deadline ? bnDate(c.deadline) : null,
    examDateBn: c.examDate ? bnDate(c.examDate) : null,
    daysLeft: daysLeftFrom(c.examDate || c.deadline),
  }));

  return { followed, suggested, alertOptIn };
}
