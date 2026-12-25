import { connectDb } from './db';
import Attempt from './models/Attempt';
import ChallengeAttempt from './models/ChallengeAttempt';
import DailyPlan, { type IPlanTask, type IWeakTopicSnapshot } from './models/DailyPlan';
import MistakeVault from './models/MistakeVault';
import UserProfile from './models/UserProfile';
import { resolveExamByAnyLabel } from './config/exams';
import { addDays, todayDhaka } from './date-dhaka';
import { toBnDigits } from './bn-digits';
import {
  PREPARE_TOPICS,
  getPrepareTopic,
  topicDisplayLabel,
  topicKeyForBankRow,
  type PrepareTopic,
} from './prepare/taxonomy';
import { getTopicLabelBn } from './question-bank-taxonomy';

export const WEAK_TOPIC_MIN_SAMPLE = 3;

export function resolvePrepareCategoryForExam(targetExam?: string | null): string {
  if (!targetExam) return 'bcs';
  const resolved = resolveExamByAnyLabel(targetExam);
  const slug = resolved?.prepareSlug || 'bcs';
  if (slug === 'bb-ad' || slug === 'combined-bank') return 'bank';
  if (['bcs', 'bank', 'ntrca', 'primary', 'govt'].includes(slug)) return slug;
  return 'bcs';
}

export function findPrepareTopicMeta(
  topicStr?: string | null,
  subjectCanonical?: string | null
): PrepareTopic | null {
  const clean = (topicStr || '').trim();
  if (!clean) return null;

  if (subjectCanonical) {
    const key = topicKeyForBankRow(subjectCanonical, clean);
    if (key) {
      const found = getPrepareTopic(key);
      if (found) return found;
    }
  }

  const byKey = getPrepareTopic(clean);
  if (byKey) return byKey;

  const lower = clean.toLowerCase();
  return (
    PREPARE_TOPICS.find(
      (t) =>
        t.canonical.toLowerCase() === lower ||
        t.slug.toLowerCase() === lower ||
        t.labelBn === clean
    ) || null
  );
}

export function buildWeakTopicLinks(
  categorySlug: string,
  subjectKey: string,
  topicKey: string
) {
  const cat = ['bcs', 'bank', 'ntrca', 'primary', 'govt'].includes(categorySlug)
    ? categorySlug
    : 'bcs';
  return {
    noteHref: `/prepare/${cat}/${subjectKey}/${topicKey}`,
    practiceHref: `/tests/topic-${cat}-${subjectKey}-${topicKey}-10`,
  };
}

/**
 * Compute weak topics for a logged-in user from Attempt history (min sample = 3)
 * and enrich each with 1 note link, 10Q practice link, and unresolved MistakeVault count.
 */
export async function computeWeakTopicsForUser(
  userEmail: string,
  categorySlug?: string,
  limit = 4
): Promise<IWeakTopicSnapshot[]> {
  await connectDb();
  const cleanEmail = userEmail.toLowerCase().trim();
  const profile: any = await UserProfile.findOne({ email: cleanEmail })
    .select('targetExam')
    .lean();
  const cat = categorySlug || resolvePrepareCategoryForExam(profile?.targetExam);

  const grouped = (await Attempt.aggregate([
    { $match: { userEmail: cleanEmail, topic: { $nin: ['', null] } } },
    {
      $group: {
        _id: '$topic',
        subject: { $first: '$subject' },
        total: { $sum: 1 },
        correct: { $sum: { $cond: ['$isCorrect', 1, 0] } },
      },
    },
    {
      $addFields: {
        wrong: { $subtract: ['$total', '$correct'] },
        accuracy: { $divide: ['$correct', '$total'] },
      },
    },
    { $match: { total: { $gte: WEAK_TOPIC_MIN_SAMPLE }, wrong: { $gte: 1 } } },
    { $sort: { accuracy: 1, wrong: -1, total: -1 } },
    { $limit: limit * 2 },
  ])) as Array<{
    _id: string;
    subject: string;
    total: number;
    correct: number;
    wrong: number;
    accuracy: number;
  }>;

  const cards: IWeakTopicSnapshot[] = [];
  const seenKeys = new Set<string>();

  for (const row of grouped) {
    if (cards.length >= limit) break;
    const meta = findPrepareTopicMeta(row._id, row.subject);
    if (!meta) continue;
    if (seenKeys.has(meta.key)) continue;
    seenKeys.add(meta.key);

    const links = buildWeakTopicLinks(cat, meta.subjectKey, meta.key);
    const mistakeCount = await MistakeVault.countDocuments({
      userEmail: cleanEmail,
      isResolved: false,
      $or: [{ topic: row._id }, { topic: meta.canonical }, { topic: meta.key }],
    });

    cards.push({
      topicCanonical: meta.canonical,
      topicKey: meta.key,
      subjectKey: meta.subjectKey,
      categorySlug: cat,
      labelBn: getTopicLabelBn(meta.canonical) || topicDisplayLabel(meta),
      total: row.total,
      correct: row.correct,
      wrong: row.wrong,
      accuracy: Math.round(row.accuracy * 100),
      mistakeCount,
      noteHref: links.noteHref,
      practiceHref: links.practiceHref,
    });
  }

  return cards;
}

/**
 * Build weak-topic cards immediately from a completed test's wrong answers
 * (works for both guests and logged-in users after Daily10 / Mock / Paper).
 */
export async function computeWeakTopicsFromSessionItems(
  items: Array<{
    topicCanonical?: string | null;
    topic?: string | null;
    subjectCanonical?: string | null;
    topicKey?: string | null;
    subjectKey?: string | null;
    isCorrect: boolean | null;
  }>,
  options: {
    userEmail?: string | null;
    categorySlug?: string;
    limit?: number;
  } = {}
): Promise<IWeakTopicSnapshot[]> {
  const cat = options.categorySlug || 'bcs';
  const limit = options.limit ?? 3;
  const stats = new Map<
    string,
    { meta: PrepareTopic; total: number; correct: number; wrong: number }
  >();

  for (const item of items) {
    if (item.isCorrect === null || item.isCorrect === undefined) continue;
    const meta =
      (item.topicKey ? getPrepareTopic(item.topicKey) : null) ||
      findPrepareTopicMeta(item.topicCanonical || item.topic, item.subjectCanonical);
    if (!meta) continue;
    const cur = stats.get(meta.key) || { meta, total: 0, correct: 0, wrong: 0 };
    cur.total += 1;
    if (item.isCorrect) cur.correct += 1;
    else cur.wrong += 1;
    stats.set(meta.key, cur);
  }

  const weakList = [...stats.values()]
    .filter((s) => s.wrong > 0)
    .sort((a, b) => b.wrong - a.wrong || a.correct / a.total - b.correct / b.total)
    .slice(0, limit);

  const cards: IWeakTopicSnapshot[] = [];
  const cleanEmail = options.userEmail?.toLowerCase().trim() || '';
  if (cleanEmail) await connectDb();

  for (const s of weakList) {
    const links = buildWeakTopicLinks(cat, s.meta.subjectKey, s.meta.key);
    const mistakeCount = cleanEmail
      ? await MistakeVault.countDocuments({
          userEmail: cleanEmail,
          isResolved: false,
          $or: [{ topic: s.meta.canonical }, { topic: s.meta.key }],
        })
      : s.wrong;

    cards.push({
      topicCanonical: s.meta.canonical,
      topicKey: s.meta.key,
      subjectKey: s.meta.subjectKey,
      categorySlug: cat,
      labelBn: getTopicLabelBn(s.meta.canonical) || topicDisplayLabel(s.meta),
      total: s.total,
      correct: s.correct,
      wrong: s.wrong,
      accuracy: Math.round((s.correct / s.total) * 100),
      mistakeCount,
      noteHref: links.noteHref,
      practiceHref: links.practiceHref,
    });
  }

  return cards;
}

export async function getOrGenerateUserPlan(userEmail: string, dateStr = todayDhaka()) {
  await connectDb();
  const cleanEmail = userEmail.toLowerCase().trim();
  const tomorrowDate = addDays(dateStr, 1);
  const now = new Date();
  const tomorrowEnd = new Date(`${tomorrowDate}T23:59:59+06:00`);

  const [existingPlan, profile, weakTopics, dueMistakeCount, dueTomorrowCount, daily10Done] =
    await Promise.all([
      DailyPlan.findOne({ userEmail: cleanEmail, date: dateStr }).lean(),
      UserProfile.findOne({ email: cleanEmail }).select('targetExam').lean(),
      computeWeakTopicsForUser(cleanEmail, undefined, 4),
      MistakeVault.countDocuments({
        userEmail: cleanEmail,
        isResolved: false,
        $or: [
          { 'sm2.dueDate': { $lte: now } },
          { sm2: { $exists: false } },
          { 'sm2.dueDate': null },
        ],
      }),
      MistakeVault.countDocuments({
        userEmail: cleanEmail,
        isResolved: false,
        'sm2.dueDate': { $gt: now, $lte: tomorrowEnd },
      }),
      ChallengeAttempt.exists({ userEmail: cleanEmail, date: dateStr }),
    ]);

  const cat = resolvePrepareCategoryForExam((profile as any)?.targetExam);
  const completedMap = new Map<string, { completed: boolean; completedAt: Date | null }>();
  for (const t of (existingPlan as any)?.tasks || []) {
    completedMap.set(t.id, {
      completed: Boolean(t.completed),
      completedAt: t.completedAt || null,
    });
  }

  const tasks: IPlanTask[] = [];

  // Task 1: Top weak topic (note + 10Q practice + mistake count)
  if (weakTopics[0]) {
    const w = weakTopics[0];
    const id = `weak:${w.topicKey}`;
    const prev = completedMap.get(id);
    tasks.push({
      id,
      type: 'weak_topic',
      titleBn: `${w.labelBn} ঝালাই করুন`,
      subtitleBn: `সঠিকতা ${toBnDigits(w.accuracy)}% · নোট পড়ে ১০ প্রশ্নের প্র্যাকটিস দিন`,
      topicKey: w.topicKey,
      subjectKey: w.subjectKey,
      categorySlug: w.categorySlug,
      noteHref: w.noteHref,
      practiceHref: w.practiceHref,
      mistakeCount: w.mistakeCount,
      completed: Boolean(prev?.completed),
      completedAt: prev?.completedAt || null,
    });
  }

  // Task 2: Mistake revision queue if due > 0, else second weak topic
  if (dueMistakeCount > 0) {
    const id = 'mistake_review:due';
    const prev = completedMap.get(id);
    tasks.push({
      id,
      type: 'mistake_review',
      titleBn: `আজ ${toBnDigits(dueMistakeCount)}টি ভুলের রিভিশন দিন`,
      subtitleBn: 'আগে ভুল করা প্রশ্নগুলো পুনরায় যাচাই করে পাকা করুন',
      noteHref: '/mistakes',
      practiceHref: '/mistakes/review',
      mistakeCount: dueMistakeCount,
      completed: Boolean(prev?.completed),
      completedAt: prev?.completedAt || null,
    });
  } else if (weakTopics[1]) {
    const w = weakTopics[1];
    const id = `weak:${w.topicKey}`;
    const prev = completedMap.get(id);
    tasks.push({
      id,
      type: 'weak_topic',
      titleBn: `${w.labelBn} অনুশীলন করুন`,
      subtitleBn: `সঠিকতা ${toBnDigits(w.accuracy)}% · নোট ও ১০ প্রশ্নের প্র্যাকটিস`,
      topicKey: w.topicKey,
      subjectKey: w.subjectKey,
      categorySlug: w.categorySlug,
      noteHref: w.noteHref,
      practiceHref: w.practiceHref,
      mistakeCount: w.mistakeCount,
      completed: Boolean(prev?.completed),
      completedAt: prev?.completedAt || null,
    });
  }

  // Task 3: Daily-10 (or third weak topic if tasks < 3)
  if (tasks.length < 3) {
    const id = 'daily10:today';
    const prev = completedMap.get(id);
    const done = Boolean(daily10Done) || Boolean(prev?.completed);
    tasks.push({
      id,
      type: 'daily_practice',
      titleBn: 'আজকের ১০টি প্রশ্ন সমাধান করুন',
      subtitleBn: 'প্রতিদিন ১০টি যাচাইকৃত প্রশ্নে নিজেকে যাচাই করুন',
      practiceHref: '/daily-10',
      noteHref: `/prepare/${cat}`,
      completed: done,
      completedAt: done ? prev?.completedAt || now : null,
    });
  }

  if (tasks.length < 3 && weakTopics[1] && !tasks.some((t) => t.topicKey === weakTopics[1].topicKey)) {
    const w = weakTopics[1];
    const id = `weak:${w.topicKey}`;
    const prev = completedMap.get(id);
    tasks.push({
      id,
      type: 'weak_topic',
      titleBn: `${w.labelBn} অনুশীলন করুন`,
      subtitleBn: `সঠিকতা ${toBnDigits(w.accuracy)}% · নোট ও ১০ প্রশ্নের প্র্যাকটিস`,
      topicKey: w.topicKey,
      subjectKey: w.subjectKey,
      categorySlug: w.categorySlug,
      noteHref: w.noteHref,
      practiceHref: w.practiceHref,
      mistakeCount: w.mistakeCount,
      completed: Boolean(prev?.completed),
      completedAt: prev?.completedAt || null,
    });
  }

  // Tomorrow plan (max 3 tasks)
  const tomorrowTasks: IPlanTask[] = [];
  const nextWeak = weakTopics.filter((w) => !tasks.some((t) => t.topicKey === w.topicKey));
  const tomorrowWeakPool = nextWeak.length > 0 ? nextWeak : weakTopics;

  if (tomorrowWeakPool[0]) {
    const w = tomorrowWeakPool[0];
    tomorrowTasks.push({
      id: `tomorrow:weak:${w.topicKey}`,
      type: 'weak_topic',
      titleBn: `${w.labelBn} পুনরায় অনুশীলন`,
      subtitleBn: 'নোট রিভিশন ও ১০ প্রশ্নের প্র্যাকটিস সেট',
      topicKey: w.topicKey,
      subjectKey: w.subjectKey,
      categorySlug: w.categorySlug,
      noteHref: w.noteHref,
      practiceHref: w.practiceHref,
      mistakeCount: w.mistakeCount,
      completed: false,
      completedAt: null,
    });
  }

  if (dueTomorrowCount > 0) {
    tomorrowTasks.push({
      id: 'tomorrow:mistake_review',
      type: 'mistake_review',
      titleBn: `আগামীকাল ${toBnDigits(dueTomorrowCount)}টি ভুলের রিভিশন`,
      subtitleBn: 'নির্ধারিত রিভিশন সেশন সম্পন্ন করুন',
      noteHref: '/mistakes',
      practiceHref: '/mistakes/review',
      mistakeCount: dueTomorrowCount,
      completed: false,
      completedAt: null,
    });
  }

  if (tomorrowTasks.length < 3) {
    tomorrowTasks.push({
      id: 'tomorrow:daily10',
      type: 'daily_practice',
      titleBn: 'আগামীকালের ১০টি নতুন প্রশ্ন',
      subtitleBn: 'দৈনিক প্রস্তুতির ধারা বজায় রাখুন',
      practiceHref: '/daily-10',
      noteHref: `/prepare/${cat}`,
      completed: false,
      completedAt: null,
    });
  }

  const finalTasks = tasks.slice(0, 3);
  const finalTomorrow = tomorrowTasks.slice(0, 3);

  const saved = await DailyPlan.findOneAndUpdate(
    { userEmail: cleanEmail, date: dateStr },
    {
      $set: {
        tomorrowDate,
        tasks: finalTasks,
        tomorrowTasks: finalTomorrow,
        weakTopics,
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  ).lean();

  return {
    date: saved.date,
    tomorrowDate: saved.tomorrowDate,
    tasks: saved.tasks,
    tomorrowTasks: saved.tomorrowTasks,
    weakTopics: saved.weakTopics,
    dueMistakeCount,
    minSample: WEAK_TOPIC_MIN_SAMPLE,
  };
}

export async function togglePlanTask(
  userEmail: string,
  dateStr: string,
  taskId: string,
  completed: boolean
) {
  await connectDb();
  const cleanEmail = userEmail.toLowerCase().trim();
  // Ensure today's plan exists first
  await getOrGenerateUserPlan(cleanEmail, dateStr);

  const updated = await DailyPlan.findOneAndUpdate(
    { userEmail: cleanEmail, date: dateStr, 'tasks.id': taskId },
    {
      $set: {
        'tasks.$.completed': completed,
        'tasks.$.completedAt': completed ? new Date() : null,
      },
    },
    { new: true }
  ).lean();

  return updated;
}
