import { connectDb } from '../db';
import UserProfile from '../models/UserProfile';
import Attempt from '../models/Attempt';
import MistakeVault from '../models/MistakeVault';
import DailyPlan from '../models/DailyPlan';
import TopicNote from '../models/TopicNote';
import Circular from '../models/Circular';
import { EconomicStat } from '../models/EconomicStat';
import QuestionBankItem from '../models/QuestionBank';
import { todayDhaka } from '../date-dhaka';
import { getTopicLabelBn } from '../question-bank-taxonomy';
import { getPrepareTopic, prepareSlugForBankCategory } from '../prepare/taxonomy';
import { bnDate } from '../circulars';
import type {
  OwlCitation,
  OwlGroundedFact,
  OwlPageContext,
  OwlUserContextSnapshot,
} from './types';

function escapeRegex(input: string): string {
  return input.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function truncate(val: string | undefined | null, max = 400): string {
  if (!val) return '';
  const clean = String(val).replace(/\s+/g, ' ').trim();
  return clean.length > max ? `${clean.slice(0, max)}…` : clean;
}

/**
 * Enforce anti-spoiler rule for active tests:
 * Strip `correctAnswer` & `explanation` unless the question is revealed.
 */
export function sanitizePageContext(raw?: OwlPageContext | null): OwlPageContext | null {
  if (!raw) return null;
  const isActiveUnrevealed =
    raw.surface === 'test_active' && raw.entity && raw.entity.isRevealed !== true;

  if (!raw.entity) return raw;

  return {
    ...raw,
    entity: {
      ...raw.entity,
      title: truncate(raw.entity.title, 300),
      question: truncate(raw.entity.question, 900),
      correctAnswer: isActiveUnrevealed ? undefined : truncate(raw.entity.correctAnswer, 250),
      explanation: isActiveUnrevealed ? undefined : truncate(raw.entity.explanation, 800),
    },
  };
}

/**
 * Load authenticated user's study snapshot (profile, weak topics, due mistakes, today's plan).
 */
export async function loadUserContextSnapshot(
  userEmail?: string | null
): Promise<OwlUserContextSnapshot | null> {
  const email = userEmail?.toLowerCase().trim();
  if (!email) return null;

  await connectDb();
  const now = new Date();
  const todayStr = todayDhaka(now);

  const [profile, weakAgg, totalAttempts, correctAttempts, dueMistakeCount, recentMistakes, dailyPlan] =
    await Promise.all([
      UserProfile.findOne({ email })
        .select('name targetExam preparationStage streakCount diagnosticResult')
        .lean(),
      Attempt.aggregate([
        { $match: { userEmail: email, topic: { $nin: ['', null] } } },
        {
          $group: {
            _id: '$topic',
            total: { $sum: 1 },
            correct: { $sum: { $cond: ['$isCorrect', 1, 0] } },
          },
        },
        { $match: { total: { $gte: 3 } } },
        { $addFields: { accuracy: { $divide: ['$correct', '$total'] } } },
        { $sort: { accuracy: 1, total: -1 } },
        { $limit: 3 },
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
      MistakeVault.find({ userEmail: email, isResolved: false })
        .sort({ lastFailedAt: -1 })
        .limit(3)
        .select('wordOrTitle topic failureCount')
        .lean(),
      DailyPlan.findOne({ userEmail: email, date: todayStr })
        .select('tasks')
        .lean(),
    ]);

  const p = profile as any;
  let weakTopics = (weakAgg as any[]).map((t) => ({
    topicKey: String(t._id),
    labelBn: getTopicLabelBn(t._id),
    accuracy: Math.round(Number(t.accuracy || 0) * 100),
    total: Number(t.total || 0),
  }));

  if (weakTopics.length === 0 && Array.isArray(p?.diagnosticResult?.weakTopics)) {
    weakTopics = p.diagnosticResult.weakTopics.slice(0, 3).map((wt: any) => ({
      topicKey: String(wt.topicKey || ''),
      labelBn: String(wt.labelBn || wt.topicKey || ''),
      accuracy: Math.round(Number(wt.accuracy || 0)),
      total: 0,
    }));
  }

  return {
    email,
    name: p?.name || undefined,
    targetExam: p?.targetExam || undefined,
    preparationStage: p?.preparationStage || undefined,
    streakCount: Number(p?.streakCount || 0),
    overallAccuracy: totalAttempts ? Math.round((correctAttempts / totalAttempts) * 100) : 0,
    totalAttempts,
    dueMistakeCount,
    weakTopics,
    recentMistakes: (recentMistakes as any[]).map((m) => ({
      title: truncate(m.wordOrTitle, 90),
      topic: m.topic || undefined,
      failureCount: Number(m.failureCount || 1),
    })),
    todayPlanTasks: Array.isArray((dailyPlan as any)?.tasks)
      ? (dailyPlan as any).tasks.slice(0, 3).map((t: any) => ({
          titleBn: String(t.titleBn || ''),
          completed: Boolean(t.completed),
          type: String(t.type || ''),
        }))
      : [],
  };
}

const STOP_WORDS = new Set([
  'কী',
  'কি',
  'কে',
  'কোন',
  'কোনটি',
  'কেন',
  'কত',
  'কিভাবে',
  'কীভাবে',
  'বলুন',
  'বোঝাও',
  'ব্যাখ্যা',
  'দাও',
  'দিন',
  'করুন',
  'করব',
  'করার',
  'পারি',
  'সহজ',
  'সহজে',
  'মনে',
  'রাখব',
  'রাখার',
  'নিয়ম',
  'নিয়ম',
  'কৌশল',
  'উপায়',
  'উপায়',
  'সম্পর্কে',
  'বিষয়ে',
  'বিষয়ে',
  'উদাহরণ',
  'পার্থক্য',
  'প্রকার',
  'হবে',
  'আছে',
  'এবং',
  'আর',
  'the',
  'what',
  'is',
  'are',
  'how',
  'why',
  'and',
  'for',
  'with',
  'about',
  'explain',
  'bcs',
  'bank',
]);

function formatExamBadge(exam?: string | null, year?: number | string | null): string {
  const cleanExam = String(exam || '').replace(/\s+/g, ' ').trim();
  const yrStr = year ? String(year).trim() : '';
  if (!cleanExam) return yrStr ? `প্রশ্নব্যাংক (${yrStr})` : 'প্রশ্নব্যাংক';
  const short = cleanExam.length > 26 ? `${cleanExam.slice(0, 26).trim()}…` : cleanExam;
  if (yrStr && !short.includes(yrStr)) {
    return `${short} (${yrStr})`;
  }
  return short;
}

function extractSearchTerms(query: string, pageContext?: OwlPageContext | null): string[] {
  const combined = [
    query,
    pageContext?.topicLabelBn || '',
    pageContext?.entity?.title || '',
  ]
    .join(' ')
    .trim();

  const tokens = combined
    .split(/[\s,।?!;:'"()\[\]{}\/\\]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 3 && !STOP_WORDS.has(t.toLowerCase()));

  return Array.from(new Set(tokens)).slice(0, 5);
}

/**
 * Retrieve verified facts from MongoDB (`TopicNote`, `Circular`, `EconomicStat`, `QuestionBank`)
 * to ground Owl AI responses and generate clickable OwlPrep citations.
 */
export async function retrieveGroundedFacts(
  query: string,
  pageContext?: OwlPageContext | null
): Promise<OwlGroundedFact[]> {
  await connectDb();
  const facts: OwlGroundedFact[] = [];
  const terms = extractSearchTerms(query, pageContext);
  const lowerQuery = query.toLowerCase();
  const isActiveUnrevealed =
    pageContext?.surface === 'test_active' && pageContext.entity?.isRevealed !== true;

  // 1. TopicNote lookup when topicKey is known
  const topicLookupKey = pageContext?.topicKey;
  const tasks: Promise<void>[] = [];

  if (topicLookupKey) {
    tasks.push(
      (async () => {
        const note = await TopicNote.findOne({
          topicKey: topicLookupKey,
          status: 'published',
          $or: [
            { categorySlug: pageContext?.categorySlug || null },
            { categorySlug: null },
          ],
        })
          .sort({ categorySlug: -1 })
          .select('topicKey categorySlug noteBn tricks traps')
          .lean();

        if (note) {
          const n = note as any;
          const tMeta = getPrepareTopic(topicLookupKey);
          const catSlug = pageContext?.categorySlug || 'bcs';
          const subjSlug = tMeta?.subjectKey || pageContext?.subjectKey || 'english';
          const href = `/prepare/${catSlug}/${subjSlug}/${topicLookupKey}`;
          const tricksText = Array.isArray(n.tricks) && n.tricks.length ? `Tricks: ${n.tricks.slice(0, 3).join(' | ')}` : '';
          const trapsText = Array.isArray(n.traps) && n.traps.length ? `Traps: ${n.traps.slice(0, 3).join(' | ')}` : '';
          const snippet = truncate(n.noteBn, 450);

          facts.push({
            citation: {
              type: 'topic_note',
              title: `${pageContext?.topicLabelBn || tMeta?.labelBn || topicLookupKey} — লেকচার নোট`,
              href,
              badge: 'যাচাইকৃত নোট',
              snippet,
            },
            promptBlock: `[Verified TopicNote: ${topicLookupKey}]\nSummary: ${snippet}\n${tricksText}\n${trapsText}`.trim(),
          });
        }
      })()
    );
  }

  // 2. Circulars lookup when user asks about circulars/deadlines/exams or is on circulars surface
  const circularIntent =
    pageContext?.surface === 'circulars' ||
    /সার্কুলার|নিয়োগ|নিয়োগ|বিজ্ঞপ্তি|ডেডলাইন|আবেদন|পরীক্ষার তারিখ|circular|deadline|bcs|ব্যাংক|admit|রেজাল্ট/i.test(
      lowerQuery
    );

  if (circularIntent) {
    tasks.push(
      (async () => {
        const filter: any = { status: { $in: ['open', 'exam', 'admit', 'result'] } };
        if (terms.length > 0 && pageContext?.surface !== 'circulars') {
          const regex = new RegExp(terms.slice(0, 3).map(escapeRegex).join('|'), 'i');
          filter.$or = [{ titleBn: regex }, { organisation: regex }, { category: regex }];
        }
        let rows = await Circular.find(filter)
          .sort({ deadline: 1, examDate: 1 })
          .limit(3)
          .select('titleBn organisation category status deadline examDate sourceName')
          .lean();

        if (rows.length === 0) {
          rows = await Circular.find({ status: { $in: ['open', 'exam', 'admit'] } })
            .sort({ deadline: 1 })
            .limit(3)
            .select('titleBn organisation category status deadline examDate sourceName')
            .lean();
        }

        for (const r of rows as any[]) {
          const deadlineStr = r.deadline ? bnDate(r.deadline) : 'মূল বিজ্ঞপ্তিতে';
          const examStr = r.examDate ? bnDate(r.examDate) : 'ঘোষিত হয়নি';
          facts.push({
            citation: {
              type: 'circular',
              title: r.titleBn,
              href: `/circulars/${String(r._id)}`,
              badge: 'যাচাইকৃত সার্কুলার',
            },
            promptBlock: `[Verified Circular]\nTitle: ${r.titleBn}\nOrg: ${r.organisation} | Status: ${r.status}\nDeadline: ${deadlineStr} | Exam Date: ${examStr} | Source: ${r.sourceName}`,
          });
        }
      })()
    );
  }

  // 3. EconomicStat lookup for banking/economy/budget/GDP/inflation/remittance queries
  const econIntent =
    /repo|crr|slr|gdp|inflation|মূল্যস্ফীতি|রেমিট্যান্স|রিজার্ভ|বাজেট|ব্যাংক|অর্থনীতি|বাংলাদেশ ব্যাংক|monetary|policy|export|import/i.test(
      lowerQuery
    );

  if (econIntent && terms.length > 0) {
    tasks.push(
      (async () => {
        const regex = new RegExp(terms.slice(0, 4).map(escapeRegex).join('|'), 'i');
        const stats = await EconomicStat.find({
          isVerified: true,
          $or: [{ titleEn: regex }, { titleBn: regex }, { tags: regex }],
        })
          .sort({ order: 1 })
          .limit(2)
          .select('titleEn titleBn benchmarkDataBn timeframeBn source examTipBn')
          .lean();

        for (const s of stats as any[]) {
          facts.push({
            citation: {
              type: 'economic_stat',
              title: `${s.titleBn} (${s.timeframeBn || 'সাম্প্রতিক'})`,
              href: '/focus-writing/stat-vault',
              badge: 'ইকোনমিক ডেটা',
            },
            promptBlock: `[Verified EconomicStat]\n${s.titleBn} (${s.titleEn}): ${s.benchmarkDataBn} (${s.timeframeBn || ''}) | Source: ${s.source}${s.examTipBn ? ` | Tip: ${s.examTipBn}` : ''}`,
          });
        }
      })()
    );
  }

  // 4. QuestionBank verified PYQ lookup (skipped on unrevealed active test to prevent answer leaks)
  if (!isActiveUnrevealed && (topicLookupKey || terms.length > 0)) {
    tasks.push(
      (async () => {
        const tMeta = topicLookupKey ? getPrepareTopic(topicLookupKey) : null;
        const qbFilter: any = { isPublished: true, cancelled: false };
        if (tMeta?.canonical) {
          qbFilter.topicCanonical = tMeta.canonical;
        } else if (terms.length > 0) {
          const regex = new RegExp(terms.slice(0, 3).map(escapeRegex).join('|'), 'i');
          qbFilter.$or = [{ question: regex }, { topicCanonical: regex }, { topicLabelBn: regex }];
        }

        const pyqs = await QuestionBankItem.find(qbFilter)
          .sort({ repeatCount: -1, year: -1 })
          .limit(2)
          .select('sourceId category subject topicCanonical question correctAnswer exam year explanationBn')
          .lean();

        for (const q of pyqs as any[]) {
          const cat = prepareSlugForBankCategory(q.category) || 'bcs';
          const cleanQuestion = String(q.question || '').replace(/<[^>]+>/g, ' ');
          facts.push({
            citation: {
              type: 'question_bank',
              title: truncate(cleanQuestion, 75),
              href: `/prepare/${cat}`,
              badge: formatExamBadge(q.exam, q.year),
            },
            promptBlock: `[Verified Past Question${q.exam ? ` — ${q.exam}${q.year ? ` ${q.year}` : ''}` : ''}]\nQ: ${truncate(cleanQuestion, 220)}\nAnswer: ${q.correctAnswer}\nExplanation: ${truncate(q.explanationBn, 260)}`,
          });
        }
      })()
    );
  }

  // Execute with a 1.5s soft timeout so DB slowness never stalls chat responses
  await Promise.race([
    Promise.allSettled(tasks),
    new Promise((resolve) => setTimeout(resolve, 1500)),
  ]);

  // Deduplicate citations by href + title
  const seen = new Set<string>();
  const deduped: OwlGroundedFact[] = [];
  for (const f of facts) {
    const key = `${f.citation.type}:${f.citation.title}`;
    if (!seen.has(key)) {
      seen.add(key);
      deduped.push(f);
    }
  }

  return deduped.slice(0, 5);
}

/**
 * Assemble complete user + page + grounded context for a chat turn.
 */
export async function buildOwlRuntimeContext(params: {
  userEmail?: string | null;
  query: string;
  pageContext?: OwlPageContext | null;
  includeUserContext?: boolean;
}): Promise<{
  pageContext: OwlPageContext | null;
  userSnapshot: OwlUserContextSnapshot | null;
  groundedFacts: OwlGroundedFact[];
  citations: OwlCitation[];
}> {
  const sanitizedPage = sanitizePageContext(params.pageContext);

  const [userSnapshot, groundedFacts] = await Promise.all([
    params.includeUserContext !== false && params.userEmail
      ? loadUserContextSnapshot(params.userEmail).catch(() => null)
      : Promise.resolve(null),
    retrieveGroundedFacts(params.query, sanitizedPage).catch(() => []),
  ]);

  const citations = groundedFacts.map((g) => g.citation);

  // Add helpful navigation citations when user has due mistakes or planner tasks
  if (userSnapshot?.dueMistakeCount && userSnapshot.dueMistakeCount > 0 && citations.length < 5) {
    if (/ভুল|রিভিশন|দুর্বল|mistake|plan|প্ল্যান|রুটিন/i.test(params.query)) {
      citations.push({
        type: 'mistakes',
        title: `রিভিশনের জন্য বাকি ভুল (${userSnapshot.dueMistakeCount}টি)`,
        href: '/mistakes/review',
        badge: 'ভুলের খাতা',
      });
    }
  }

  return {
    pageContext: sanitizedPage,
    userSnapshot,
    groundedFacts,
    citations: citations.slice(0, 5),
  };
}
