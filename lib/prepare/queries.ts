/**
 * Server-side DB queries for the /prepare flow.
 *
 * Publishable rule (Joy's authenticity rule): previous-year questions reach
 * users/tests only when cross-checked, non-cancelled and not stale.
 * New practice questions may join pools only when editorially published
 * (reviewStatus='published') — they never carry an exam tag.
 */
import { unstable_cache } from 'next/cache';
import { connectDb } from '../db';
import QuestionBankItem from '../models/QuestionBank';
import CategoryTopic from '../models/CategoryTopic';
import TopicNote from '../models/TopicNote';
import Blueprint from '../models/Blueprint';
import Attempt from '../models/Attempt';
import MistakeVault from '../models/MistakeVault';
import TestAttempt from '../models/TestAttempt';
import TestSet from '../models/TestSet';
import {
  bankCategoryForPrepareSlug,
  getPrepareTopic,
  subjectKeyForCanonical,
  topicKeyForBankRow,
} from './taxonomy';
import { getSeedBlueprint, type BlueprintSeed } from './blueprints';
import { computeCategoryTopics, type CategoryTopicComputed } from './frequency';

/** Mongo filter for everything a user/test may ever see. */
export function publishableFilter(extra: Record<string, any> = {}): Record<string, any> {
  return {
    $and: [
      { cancelled: { $ne: true }, stale: { $ne: true } },
      {
        $or: [
          { isPublished: true, verified: 'cross-checked' },
          { isPractice: true, reviewStatus: 'published' },
        ],
      },
      extra,
    ],
  };
}

/** One canonical publishable count used by banner, question bank and prepare. */
export const getPublishableCount = unstable_cache(
  async (categorySlug?: string): Promise<number> => {
    await connectDb();
    const filter: Record<string, any> = { ...publishableFilter() };
    const bankCat = categorySlug ? bankCategoryForPrepareSlug(categorySlug) : null;
    if (bankCat) filter.$and.push({ category: bankCat });
    return QuestionBankItem.countDocuments(filter);
  },
  ['prepare-publishable-count-v1'],
  { revalidate: 300 }
);

export interface CategoryStats {
  pyCount: number;
  totalPapers: number;
  subjectKeys: string[];
  mockSetCount: number;
}

/** Distinct papers = distinct (exam, year) pairs in the publishable pool. */
export const getCategoryStats = unstable_cache(
  async (categorySlug: string): Promise<CategoryStats> => {
    await connectDb();
    const bankCat = bankCategoryForPrepareSlug(categorySlug);
    const base = publishableFilter(bankCat ? { category: bankCat } : {});
    const [pyCount, papersAgg, subjects, mockSetCount] = await Promise.all([
      QuestionBankItem.countDocuments(base),
      QuestionBankItem.aggregate([
        { $match: base },
        { $group: { _id: { exam: '$exam', year: '$year' } } },
        { $count: 'n' },
      ]),
      QuestionBankItem.distinct('subjectCanonical', base),
      TestSet.countDocuments({ categorySlug, level: 'mock' }),
    ]);
    return {
      pyCount,
      totalPapers: papersAgg[0]?.n || 0,
      subjectKeys: [...new Set((subjects as string[]).map((s) => subjectKeyForCanonical(s)).filter(Boolean))] as string[],
      mockSetCount,
    };
  },
  ['prepare-category-stats-v1'],
  { revalidate: 300 }
);

/** Blueprint for a track: DB current version wins; seed data is the fallback. */
export const getBlueprintForTrack = unstable_cache(
  async (trackSlug: string): Promise<{ blueprint: BlueprintSeed | null; fromDb: boolean }> => {
    try {
      await connectDb();
      const doc: any = await Blueprint.findOne({ trackSlug, isCurrent: true })
        .sort({ version: -1 })
        .lean();
      if (doc) {
        return {
          fromDb: true,
          blueprint: {
            kind: doc.kind || 'mcq',
            trackSlug: doc.trackSlug,
            categorySlug: doc.categorySlug,
            version: doc.version,
            effectiveFrom: doc.effectiveFrom ? new Date(doc.effectiveFrom).toISOString().slice(0, 10) : '',
            totalMarks: doc.totalMarks,
            totalQuestions: doc.totalQuestions,
            durationMinutes: doc.durationMinutes,
            negativeMark: doc.negativeMark,
            passMark: doc.passMark ?? undefined,
            subjects: (doc.subjects || []).map((s: any) => ({
              subjectKey: s.subjectKey,
              labelBn: s.labelBn,
              marks: s.marks,
              questionCount: s.questionCount,
              topicSubjectKeys: s.topicSubjectKeys?.length ? s.topicSubjectKeys : undefined,
            })),
            sourceName: doc.sourceName,
            sourceUrl: doc.sourceUrl,
            sourceNoteBn: doc.sourceNoteBn || '',
            lastCheckedAt: doc.lastCheckedAt ? new Date(doc.lastCheckedAt).toISOString().slice(0, 10) : '',
            isCurrent: true,
          },
        };
      }
    } catch {
      // fall through to seed data
    }
    return { blueprint: getSeedBlueprint(trackSlug), fromDb: false };
  },
  ['prepare-blueprint-v1'],
  { revalidate: 300 }
);

export const getCategoryTopics = unstable_cache(
  async (categorySlug: string, subjectKey?: string): Promise<CategoryTopicComputed[]> => {
    await connectDb();
    const dbFilter: Record<string, any> = { categorySlug };
    if (subjectKey) dbFilter.subjectKey = subjectKey;
    const stored = await CategoryTopic.find(dbFilter)
      .sort({ frequencyScore: -1 })
      .lean()
      .catch(() => []);
    if (stored && stored.length > 0) {
      return stored.map((s: any) => ({
        categorySlug: s.categorySlug,
        subjectKey: s.subjectKey,
        topicKey: s.topicKey,
        questionCount: s.questionCount,
        papersContaining: s.papersContaining,
        totalPapers: s.totalPapers,
        avgPerPaper: s.avgPerPaper,
        repeatCount: s.repeatCount,
        frequencyScore: s.frequencyScore,
        priority: s.priority,
      }));
    }

    // Live fallback (frequency table not computed yet): same pure formula.
    const bankCat = bankCategoryForPrepareSlug(categorySlug);
    const docs = await QuestionBankItem.find(
      publishableFilter(bankCat ? { category: bankCat } : {}),
      { sourceId: 1, exam: 1, year: 1, repeatGroupId: 1, subjectCanonical: 1, topicCanonical: 1 }
    ).lean();
    const rows = (docs as any[])
      .map((d) => {
        const topicKey = topicKeyForBankRow(d.subjectCanonical, d.topicCanonical);
        const sk = subjectKeyForCanonical(d.subjectCanonical);
        if (!topicKey || !sk) return null;
        return {
          categorySlug,
          subjectKey: sk,
          topicKey,
          exam: d.exam || '',
          year: d.year ?? null,
          repeatGroupId: d.repeatGroupId || null,
        };
      })
      .filter(Boolean) as any[];
    const all = computeCategoryTopics(rows);
    return subjectKey ? all.filter((c) => c.subjectKey === subjectKey) : all;
  },
  ['prepare-category-topics-v1'],
  { revalidate: 300 }
);

/** Topic note for display: published (category variant first), else draft links only. */
export const getTopicNoteForDisplay = unstable_cache(
  async (
    topicKey: string,
    categorySlug: string
  ): Promise<{
    note: any | null;
    published: boolean;
    resources: Array<{ labelBn: string; url: string }>;
  }> => {
    await connectDb();
    const [catPub, globalPub] = await Promise.all([
      TopicNote.findOne({ topicKey, categorySlug, status: 'published' }).lean(),
      TopicNote.findOne({ topicKey, categorySlug: null, status: 'published' }).lean(),
    ]);
    const published = catPub || globalPub;
    if (published) {
      return {
        note: { ...published, _id: String((published as any)._id) },
        published: true,
        resources: (published as any).linkedResources || [],
      };
    }
    const [catDraft, globalDraft] = await Promise.all([
      TopicNote.findOne({ topicKey, categorySlug }).lean(),
      TopicNote.findOne({ topicKey, categorySlug: null }).lean(),
    ]);
    const draft = catDraft || globalDraft;
    return {
      note: draft ? { ...draft, _id: String((draft as any)._id) } : null,
      published: false,
      resources: (draft as any)?.linkedResources || [],
    };
  },
  ['prepare-topic-note-v1'],
  { revalidate: 300 }
);

export const getTopicPyQuestions = unstable_cache(
  async (
    categorySlug: string,
    subjectKey: string,
    topicKey: string,
    limit = 30
  ): Promise<{ total: number; rawTotal: number; questions: any[] }> => {
    await connectDb();
    const topic = getPrepareTopic(topicKey);
    if (!topic) return { total: 0, rawTotal: 0, questions: [] };
    const bankCat = bankCategoryForPrepareSlug(categorySlug);
    const subject = (await import('./taxonomy')).getPrepareSubject(subjectKey);
    const filter = publishableFilter({
      ...(bankCat ? { category: bankCat } : {}),
      subjectCanonical: subject?.canonical,
      topicCanonical: topic.canonical,
    });
    const dedupeStages: any[] = [
      { $sort: { repeatCount: -1, sourceId: 1 } },
      { $addFields: { _gk: { $ifNull: ['$repeatGroupId', '$sourceId'] } } },
      { $group: { _id: '$_gk', doc: { $first: '$$ROOT' } } },
      { $replaceRoot: { newRoot: '$doc' } },
      { $sort: { repeatCount: -1, sourceId: 1 } },
    ];
    const [rawTotal, agg] = await Promise.all([
      QuestionBankItem.countDocuments(filter),
      QuestionBankItem.aggregate([
        { $match: filter },
        ...dedupeStages,
        {
          $facet: {
            meta: [{ $count: 'n' }],
            items: [{ $limit: limit }],
          },
        },
      ]),
    ]);
    const total = agg[0]?.meta?.[0]?.n || 0;
    const questions = (agg[0]?.items || []).map((q: any) => ({
      ...q,
      _id: String(q._id),
    }));
    return { total, rawTotal, questions };
  },
  ['prepare-topic-py-v1'],
  { revalidate: 300 }
);

export interface TopicMastery {
  topicKey: string;
  subjectKey: string;
  attempts: number;
  correct: number;
  accuracy: number | null; // null = তথ্য কম (<5 attempts)
}

/** Per-user topic mastery from unified Attempts. */
export async function getMasteryByTopic(userEmail?: string | null): Promise<Map<string, TopicMastery>> {
  const map = new Map<string, TopicMastery>();
  const email = (userEmail || '').toLowerCase().trim();
  if (!email) return map;
  await connectDb();
  const rows = await Attempt.aggregate([
    { $match: { userEmail: email } },
    { $group: { _id: { subject: '$subject', topic: '$topic' }, attempts: { $sum: 1 }, correct: { $sum: { $cond: ['$isCorrect', 1, 0] } } } },
  ]);
  for (const r of rows as any[]) {
    const topicKey = topicKeyForBankRow(r._id.subject, r._id.topic);
    const sk = subjectKeyForCanonical(r._id.subject);
    if (!topicKey || !sk) continue;
    const attempts = r.attempts as number;
    map.set(topicKey, {
      topicKey,
      subjectKey: sk,
      attempts,
      correct: r.correct,
      accuracy: attempts >= 5 ? Math.round((r.correct / attempts) * 100) : null,
    });
  }
  return map;
}

export async function getWeakestTopics(userEmail?: string | null, limit = 5): Promise<TopicMastery[]> {
  const map = await getMasteryByTopic(userEmail);
  return [...map.values()]
    .filter((m) => m.attempts >= 5)
    .sort((a, b) => (a.accuracy ?? 100) - (b.accuracy ?? 100) || b.attempts - a.attempts)
    .slice(0, limit);
}

export async function getDueRevisionCount(userEmail?: string | null): Promise<number> {
  const email = (userEmail || '').toLowerCase().trim();
  if (!email) return 0;
  await connectDb();
  return MistakeVault.countDocuments({
    userEmail: email,
    isResolved: false,
    $or: [{ 'sm2.dueDate': { $lte: new Date() } }, { 'sm2.dueDate': null }, { 'sm2.dueDate': { $exists: false } }],
  });
}

export interface LeaderboardEntry {
  displayName: string;
  netScore: number;
  correct: number;
  wrong: number;
  timeSeconds: number;
  completedAt: string;
}

/** Opt-in leaderboard for one mock set: only attempts with a display name show. */
export async function getMockLeaderboard(setSlug: string, limit = 20): Promise<LeaderboardEntry[]> {
  await connectDb();
  const rows = await TestAttempt.find(
    { setSlug, displayName: { $exists: true, $ne: '' }, userEmail: { $ne: null } },
    { displayName: 1, netScore: 1, correct: 1, wrong: 1, timeSeconds: 1, completedAt: 1 }
  )
    .sort({ netScore: -1, timeSeconds: 1, completedAt: 1 })
    .limit(limit)
    .lean();
  return (rows as any[]).map((r) => ({
    displayName: r.displayName,
    netScore: r.netScore,
    correct: r.correct,
    wrong: r.wrong,
    timeSeconds: r.timeSeconds,
    completedAt: r.completedAt ? new Date(r.completedAt).toISOString() : '',
  }));
}

export async function getRecentTestAttempts(userEmail?: string | null, guestId?: string | null, limit = 10) {
  await connectDb();
  const filter: Record<string, any> = {};
  if (userEmail) filter.userEmail = userEmail.toLowerCase().trim();
  else if (guestId) filter.guestId = guestId;
  else return [];
  return TestAttempt.find(filter).sort({ completedAt: -1 }).limit(limit).lean();
}
