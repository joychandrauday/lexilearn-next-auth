/**
 * "আজকের দিন" (Today) engine.
 *
 * For a Dhaka calendar date it resolves:
 *  1. DateEvents for that MM-DD (verified only)
 *  2. curated questions linked to those events (questionIds, published only)
 *  3. topic-linked PY questions for the events' topicKeys
 *  4. a date-seeded repeat-GK top-up, honestly labelled as not date-linked
 *
 * The result is materialised once per day in TodayEdition so every visitor
 * gets the same set all day even if the bank changes mid-day.
 */
import { unstable_cache } from 'next/cache';
import { connectDb } from './db';
import DateEvent from './models/DateEvent';
import TodayEdition from './models/TodayEdition';
import QuestionBankItem from './models/QuestionBank';
import { addDays, isValidDateStr, monthDayOf, todayDhaka } from './date-dhaka';
import { toPracticeQuestion, withQuestionLabels } from './question-bank-view';
import { hashSeed, seededSort } from './seeded';

export { addDays, isValidDateStr, monthDayOf };

export const QUESTIONS_PER_DAY = 5;
const RECENT_EDITIONS = 14;

/** GK-ish canonical subjects used for the repeat top-up. */
const GK_SUBJECTS = [
  'Bangladesh Affairs',
  'International Affairs',
  'General Knowledge',
  'Banking & GK',
  'General Science',
  'ICT',
  'Geography & Environment',
  'Ethics & Governance',
];

/** FNV-1a - kept for backward compatibility with older callers. */
export { hashSeed };

async function recentSourceIds(dateStr: string): Promise<Set<string>> {
  const dates: string[] = [];
  for (let i = 1; i <= RECENT_EDITIONS; i++) dates.push(addDays(dateStr, -i));
  const editions = await TodayEdition.find({ date: { $in: dates } })
    .select('questionIds')
    .lean();
  const ids = new Set<string>();
  for (const ed of editions) for (const id of ed.questionIds || []) ids.add(id);
  return ids;
}

async function computeQuestionIds(dateStr: string): Promise<{
  questionIds: string[];
  topUpIds: string[];
}> {
  const md = monthDayOf(dateStr);
  const events = await DateEvent.find({ monthDay: md, verified: true })
    .sort({ priority: -1 })
    .lean();

  const picked: string[] = [];
  const add = (id: string) => {
    if (id && picked.length < QUESTIONS_PER_DAY && !picked.includes(id)) picked.push(id);
  };

  // 1. Curated links, in the order the editor chose.
  const explicitIds = [...new Set(events.flatMap((e: any) => e.questionIds || []))];
  if (explicitIds.length > 0) {
    const docs = await QuestionBankItem.find({
      sourceId: { $in: explicitIds },
      isPublished: true,
      verified: 'cross-checked',
      stale: { $ne: true },
    })
      .select('sourceId')
      .lean();
    const available = new Set(docs.map((d: any) => d.sourceId));
    for (const id of explicitIds) if (available.has(id)) add(id);
  }

  const recent = await recentSourceIds(dateStr);

  // 2. Topic-linked PY questions.
  if (picked.length < QUESTIONS_PER_DAY) {
    const topicKeys = [...new Set(events.flatMap((e: any) => e.topicKeys || []))];
    if (topicKeys.length > 0) {
      const candidates = await QuestionBankItem.find({
        isPublished: true,
        verified: 'cross-checked',
        stale: { $ne: true },
        topic: { $in: topicKeys },
        sourceId: { $nin: [...recent, ...picked] },
      })
        .select('sourceId')
        .lean();
      for (const q of seededSort(candidates as any[], dateStr, (c) => c.sourceId)) {
        add(q.sourceId);
        if (picked.length >= QUESTIONS_PER_DAY) break;
      }
    }
  }

  // 3. Repeat-GK top-up (honestly labelled - not date-linked).
  const topUpIds: string[] = [];
  if (picked.length < QUESTIONS_PER_DAY) {
    const candidates = await QuestionBankItem.find({
      isPublished: true,
      verified: 'cross-checked',
      stale: { $ne: true },
      repeatCount: { $gte: 2 },
      subjectCanonical: { $in: GK_SUBJECTS },
      sourceId: { $nin: [...recent, ...picked] },
    })
      .select('sourceId')
      .lean();
    for (const q of seededSort(candidates as any[], dateStr, (c) => c.sourceId)) {
      if (picked.length >= QUESTIONS_PER_DAY) break;
      add(q.sourceId);
      topUpIds.push(q.sourceId);
    }
  }

  return { questionIds: picked, topUpIds };
}

async function upcomingEvents(dateStr: string, days = 7) {
  const keys: string[] = [];
  for (let i = 1; i <= days; i++) keys.push(monthDayOf(addDays(dateStr, i)));
  const events = await DateEvent.find({ monthDay: { $in: keys }, verified: true })
    .sort({ priority: -1 })
    .limit(5)
    .lean();
  return events;
}

export interface TodayPayload {
  date: string;
  isFuture: boolean;
  events: any[];
  questions: any[];
  topUpIds: string[];
  totalQuestions: number;
  nextEvents: any[];
  extras?: {
    word?: { word: string; meaning: string; bangla: string; example?: string } | null;
    baghdhara?: { idiom: string; meaning: string } | null;
  };
}

async function hydrate(dateStr: string): Promise<TodayPayload> {
  const edition = await TodayEdition.findOne({ date: dateStr }).lean();
  const isFuture = dateStr > todayDhaka();

  const eventIds = (edition?.eventIds || []) as any[];
  const events = eventIds.length
    ? await DateEvent.find({ _id: { $in: eventIds } }).sort({ priority: -1 }).lean()
    : isFuture
      ? await DateEvent.find({ monthDay: monthDayOf(dateStr), verified: true }).sort({ priority: -1 }).lean()
      : [];

  if (isFuture) {
    return {
      date: dateStr,
      isFuture: true,
      events,
      questions: [],
      topUpIds: [],
      totalQuestions: 0,
      nextEvents: [],
    };
  }

  const sourceIds = edition?.questionIds || [];
  const docs = sourceIds.length
    ? await QuestionBankItem.find({
        sourceId: { $in: sourceIds },
        isPublished: true,
        stale: { $ne: true },
      }).lean()
    : [];
  const byId = new Map((docs as any[]).map((d) => [d.sourceId, d]));
  const questions = sourceIds
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((q) => toPracticeQuestion(withQuestionLabels(q as any)));

  const payload: TodayPayload = {
    date: dateStr,
    isFuture: false,
    events,
    questions,
    topUpIds: edition?.topUpIds || [],
    totalQuestions: questions.length,
    nextEvents: events.length === 0 ? await upcomingEvents(dateStr) : [],
  };

  // Ordinary date fallback (§3.7): also offer one word + one baghdara.
  if (events.length === 0) {
    const [{ default: Word }, { default: Baghdhara }] = await Promise.all([
      import('./models/Word'),
      import('./models/Baghdhara'),
    ]);
    const seed = dateStr;
    const words = await Word.find({ status: { $ne: 'rejected' } })
      .select('word meaning bangla example')
      .limit(200)
      .lean();
    const idioms = await Baghdhara.find().select('idiom meaning').limit(200).lean();
    payload.extras = {
      word: words.length
        ? (seededSort(words as any[], `${seed}:w`, (w) => w.word)[0] as any)
        : null,
      baghdhara: idioms.length
        ? (seededSort(idioms as any[], `${seed}:b`, (b) => b.idiom)[0] as any)
        : null,
    };
  }

  return payload;
}

const MIN_TODAY_EDITION_DATE = '2024-01-01';

const getCachedTodayEdition = unstable_cache(
  async (dateStr: string): Promise<TodayPayload> => {
    await connectDb();
    const today = todayDhaka();
    const isFuture = dateStr > today;
    if (!isFuture) {
      const existing = await TodayEdition.findOne({ date: dateStr }).lean();
      if (!existing) {
        const [{ questionIds, topUpIds }, events] = await Promise.all([
          computeQuestionIds(dateStr),
          DateEvent.find({ monthDay: monthDayOf(dateStr), verified: true })
            .sort({ priority: -1 })
            .lean(),
        ]);
        try {
          await TodayEdition.findOneAndUpdate(
            { date: dateStr },
            {
              $setOnInsert: {
                eventIds: events.map((e: any) => e._id),
                questionIds,
                topUpIds,
                generatedAt: new Date(),
              },
            },
            { upsert: true }
          );
        } catch {
          // concurrent request already materialised it - fine
        }
      }
    }

    return hydrate(dateStr);
  },
  ['today-edition-v1'],
  { revalidate: 1800 }
);

/** Get (or materialise) the edition for a Dhaka date. Future/out-of-range dates are read-only. */
export async function getTodayEdition(dateStr: string): Promise<TodayPayload> {
  if (!isValidDateStr(dateStr)) throw new Error('Invalid date');

  // Guard against crawler/bot abuse hitting historical dates like 1874-01-01
  // and materialising tens of thousands of junk TodayEdition documents.
  const maxAllowed = addDays(todayDhaka(), 365);
  if (dateStr < MIN_TODAY_EDITION_DATE || dateStr > maxAllowed) {
    return {
      date: dateStr,
      isFuture: dateStr > todayDhaka(),
      events: [],
      questions: [],
      topUpIds: [],
      totalQuestions: 0,
      nextEvents: [],
    };
  }

  return getCachedTodayEdition(dateStr);
}
