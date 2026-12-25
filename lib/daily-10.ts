/**
 * "আজকের ১০" (Daily 10) engine.
 *
 * One shared 10-question set per Dhaka date, materialised once per day:
 *   2 Bangla · 2 English · 2 GK · 1 Math · 1 Science/ICT · 1 Analytical
 *   · 1 repeat-radar question
 * Questions used in the previous 14 days are excluded.
 */
import { unstable_cache } from 'next/cache';
import { connectDb } from './db';
import DailyChallenge from './models/DailyChallenge';
import QuestionBankItem from './models/QuestionBank';
import { addDays, todayDhaka } from './date-dhaka';
import { seededSort } from './seeded';
import { toPracticeQuestion, withQuestionLabels } from './question-bank-view';
import { getTopicLabelBn } from './question-bank-taxonomy';

const RECENT_DAYS = 14;

export const DAILY_10_THEME = 'BCS + ব্যাংক মিশ্র সেট';

const SLOTS: Array<{ key: string; filter: Record<string, any> }> = [
  { key: 'bangla-1', filter: { subjectCanonical: 'Bangla' } },
  { key: 'bangla-2', filter: { subjectCanonical: 'Bangla' } },
  { key: 'english-1', filter: { subjectCanonical: 'English' } },
  { key: 'english-2', filter: { subjectCanonical: 'English' } },
  { key: 'gk-bd', filter: { subjectCanonical: 'Bangladesh Affairs' } },
  {
    key: 'gk-intl',
    filter: { subjectCanonical: { $in: ['International Affairs', 'General Knowledge'] } },
  },
  { key: 'math', filter: { subjectCanonical: 'Mathematics' } },
  { key: 'science', filter: { subjectCanonical: { $in: ['General Science', 'ICT'] } } },
  { key: 'analytical', filter: { subjectCanonical: 'Mental Ability & Analytical' } },
  { key: 'repeat', filter: { repeatCount: { $gte: 2 } } },
];

async function recentChallengeIds(dateStr: string, days = RECENT_DAYS): Promise<Set<string>> {
  const dates: string[] = [];
  for (let i = 1; i <= days; i++) dates.push(addDays(dateStr, -i));
  const docs = await DailyChallenge.find({ date: { $in: dates } }).select('questionIds').lean();
  const ids = new Set<string>();
  for (const d of docs as any[]) for (const id of d.questionIds || []) ids.add(id);
  return ids;
}

async function pickForSlot(
  filter: Record<string, any>,
  dateStr: string,
  used: Set<string>
): Promise<string | null> {
  const candidates = await QuestionBankItem.find({
    isPublished: true,
    verified: 'cross-checked',
    stale: { $ne: true },
    sourceId: { $nin: [...used] },
    ...filter,
  })
    .select('sourceId')
    .limit(300)
    .lean();

  const sorted = seededSort(
    candidates as any[],
    `${dateStr}:${JSON.stringify(filter)}`,
    (c) => c.sourceId
  );
  return sorted[0]?.sourceId || null;
}

/** Get (or materialise) the shared challenge for a Dhaka date. */
export const getOrCreateDailyChallenge = unstable_cache(
  async (dateStr: string) => {
    await connectDb();

    const existing = await DailyChallenge.findOne({ date: dateStr }).lean();
    if (existing) return existing;

    const used = await recentChallengeIds(dateStr);
    const picked: string[] = [];

    for (const slot of SLOTS) {
      if (picked.length >= 10) break;
      const id = await pickForSlot(slot.filter, dateStr, used);
      if (id) {
        picked.push(id);
        used.add(id);
      }
    }

    // Shortfall (e.g. an empty subject): fill from the whole published pool.
    if (picked.length < 10) {
      const id = await pickForSlot({}, dateStr, used);
      if (id) picked.push(id);
    }

    try {
      return await DailyChallenge.findOneAndUpdate(
        { date: dateStr },
        {
          $setOnInsert: {
            questionIds: picked,
            theme: DAILY_10_THEME,
            generatedAt: new Date(),
          },
        },
        { upsert: true, new: true }
      ).lean();
    } catch {
      // concurrent request won the race - use its document
      return await DailyChallenge.findOne({ date: dateStr }).lean();
    }
  },
  ['daily-10-challenge-v1'],
  { revalidate: 1800 }
);

/** Practice-safe questions for the shared set (no answers in the payload). */
export const getChallengeQuestions = unstable_cache(
  async (dateStr: string) => {
    await connectDb();
    const challenge = await getOrCreateDailyChallenge(dateStr);
    const ids: string[] = (challenge as any)?.questionIds || [];
    if (ids.length === 0) return [];

    const docs = await QuestionBankItem.find({
      sourceId: { $in: ids },
      isPublished: true,
      stale: { $ne: true },
    }).lean();

    const byId = new Map((docs as any[]).map((d) => [d.sourceId, d]));
    const diffRank = (d: any) =>
      d?.difficulty === 'easy' ? 0 : d?.difficulty === 'medium' ? 1 : d?.difficulty === 'hard' ? 2 : 1;
    const ordered = ids
      .map((id) => byId.get(id))
      .filter(Boolean)
      .sort((a: any, b: any) => diffRank(a) - diffRank(b));

    return ordered.map((q) => toPracticeQuestion(withQuestionLabels(q as any)));
  },
  ['daily-10-questions-v1'],
  { revalidate: 1800 }
);

export function isToday(dateStr: string): boolean {
  return dateStr === todayDhaka();
}

/**
 * Answer-by-answer review with the correct answers included.
 * Only call this AFTER an attempt (or for the attempt owner) - never for the
 * live practice payload.
 */
export async function buildReview(
  questionIds: string[],
  answers: Array<{ sourceId: string; selectedIndex: number; isCorrect: boolean }>
) {
  const docs = await QuestionBankItem.find({ sourceId: { $in: questionIds } }).lean();
  const byId = new Map((docs as any[]).map((d) => [d.sourceId, d]));
  const bySource = new Map((answers || []).map((a) => [a.sourceId, a]));

  return questionIds
    .map((id, index) => {
      const q: any = byId.get(id);
      if (!q) return null;
      const a = bySource.get(id);
      return {
        index,
        sourceId: id,
        question: q.question,
        options: q.options,
        selectedIndex: a?.selectedIndex ?? null,
        correctIndex: q.answerIndex,
        correctAnswer: q.correctAnswer,
        isCorrect: Boolean(a?.isCorrect),
        examTags: q.examTags || [],
        subjectCanonical: q.subjectCanonical || '',
        topicCanonical: q.topicCanonical || q.topic || '',
        topicLabelBn: q.topicLabelBn || getTopicLabelBn(q.topicCanonical || q.topic),
      };
    })
    .filter(Boolean);
}
