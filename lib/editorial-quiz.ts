import { addDays, dhakaDateLabelFromStr } from './date-dhaka';
import { toBnDigits } from './bn-digits';
import { DailyData } from './models/DailyData';
import type { IEditorialQuiz } from './models/EditorialQuiz';

/** Default unlock time: next morning 06:00 Asia/Dhaka. */
export function defaultEditorialUnlockAt(dateStr: string): Date {
  const nextDay = addDays(dateStr, 1);
  return new Date(`${nextDay}T06:00:00+06:00`);
}

export function buildEditorialPagePostData(quiz: Pick<
  IEditorialQuiz,
  'date' | 'title' | 'sourceTitle' | 'sourceName' | 'unlockAt'
>) {
  const dateBn = dhakaDateLabelFromStr(quiz.date, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const url = `https://growwithowl.com/editorial-quiz?date=${encodeURIComponent(quiz.date)}`;
  const headlineBn = `${quiz.title} (${dateBn})`;
  const bodyBn = [
    `📰 ${headlineBn}`,
    quiz.sourceTitle ? `সূত্র: ${quiz.sourceTitle}${quiz.sourceName ? ` (${quiz.sourceName})` : ''}` : '',
    `আজকের সম্পাদকীয় সংখ্যার উপর ভিত্তি করে ${toBnDigits(5)}টি গুরুত্বপূর্ণ প্রশ্ন। আপনার উত্তর জমা দিন — সঠিক উত্তর আগামীকাল সকাল ৬:০০টায় আনলক হবে!`,
    url,
  ]
    .filter(Boolean)
    .join('\n');

  return {
    date: quiz.date,
    url,
    headlineBn,
    bodyBn,
    unlockAtIso: new Date(quiz.unlockAt).toISOString(),
  };
}

export async function syncEditorialQuizToPostLog(quiz: IEditorialQuiz) {
  const pagePost = buildEditorialPagePostData(quiz);
  const existing = await DailyData.findOne({
    date: quiz.date,
    type: 'post-log',
  }).lean();

  const existingPayload =
    existing && typeof existing.payload === 'object' && existing.payload !== null
      ? (existing.payload as Record<string, any>)
      : {};

  await DailyData.findOneAndUpdate(
    { date: quiz.date, type: 'post-log' },
    {
      $set: {
        status: 'active',
        payload: {
          ...existingPayload,
          syncedAt: new Date().toISOString(),
          editorialQuiz: {
            ...pagePost,
            status: quiz.status,
            updatedAt: new Date().toISOString(),
          },
        },
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return pagePost;
}
