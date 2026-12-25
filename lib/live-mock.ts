import crypto from 'node:crypto';
import type { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDb } from './db';
import QuestionBankItem from './models/QuestionBank';
import LiveMock, { type ILiveMock } from './models/LiveMock';
import LiveMockAttempt, { type ILiveMockAttempt } from './models/LiveMockAttempt';
import { DailyData } from './models/DailyData';
import { seededSort } from './seeded';
import { getCanonicalExam, resolveExamByAnyLabel } from './config/exams';
import { bankCategoryForPrepareSlug, getPrepareTopic, topicDisplayLabel } from './prepare/taxonomy';
import { getTopicLabelBn } from './question-bank-taxonomy';
import { toBnDigits } from './bn-digits';
import { dhakaDateLabelFromStr } from './date-dhaka';

export const LIVE_DEVICE_COOKIE = 'owl_live_device';

const TRACK_CATEGORY_MAP: Record<string, string> = {
  bcs: 'bcs',
  'bb-ad': 'bank',
  'combined-bank': 'bank',
  bank: 'bank',
  primary: 'primary',
  ntrca: 'ntrca',
  govt: 'psc-noncadre',
  'psc-noncadre': 'psc-noncadre',
};

export function resolveTrackLabelBn(examTrack: string): string {
  const clean = (examTrack || '').trim();
  const bySlug = getCanonicalExam(clean);
  if (bySlug && bySlug.id === clean) return bySlug.labelBn;
  const resolved = resolveExamByAnyLabel(clean);
  if (resolved && resolved.aliases.some((a) => a.toLowerCase() === clean.toLowerCase())) {
    return resolved.labelBn;
  }
  return clean || 'বিসিএস ও ব্যাংক';
}

export function resolveBankCategory(examTrack: string): string | null {
  const lower = (examTrack || '').trim().toLowerCase();
  if (TRACK_CATEGORY_MAP[lower]) return TRACK_CATEGORY_MAP[lower];
  return bankCategoryForPrepareSlug(lower);
}

export function parseDhakaSchedule(scheduledDate: string, scheduledTime: string, durationMinutes: number) {
  const startsAt = new Date(`${scheduledDate}T${scheduledTime}:00+06:00`);
  const endsAt = new Date(startsAt.getTime() + durationMinutes * 60_000);
  return { startsAt, endsAt };
}

export function isValidTimeStr(value: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(value)) return false;
  const [hh, mm] = value.split(':').map(Number);
  return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59;
}

export function publishableLiveFilter(extra: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    $and: [
      {
        cancelled: { $ne: true },
        stale: { $ne: true },
        'options.3': { $exists: true },
        answerIndex: { $gte: 0 },
      },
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

export async function validateLiveQuestionIds(questionIds: string[]): Promise<{
  ok: boolean;
  error?: string;
  docs?: any[];
}> {
  if (!Array.isArray(questionIds) || questionIds.length !== 20) {
    return { ok: false, error: 'লাইভ পরীক্ষায় ঠিক ২০টি প্রশ্ন থাকতে হবে' };
  }
  const unique = [...new Set(questionIds)];
  if (unique.length !== 20) {
    return { ok: false, error: '২০টি প্রশ্ন অবশ্যই ভিন্ন ভিন্ন হতে হবে' };
  }
  await connectDb();
  const docs = await QuestionBankItem.find({
    sourceId: { $in: unique },
    ...publishableLiveFilter(),
  }).lean();

  if (docs.length !== 20) {
    const found = new Set((docs as any[]).map((d) => d.sourceId));
    const missing = unique.filter((id) => !found.has(id));
    return {
      ok: false,
      error: `যাচাইকৃত পুল থেকে ২০টি প্রশ্ন পাওয়া যায়নি (অনুপস্থিত/অপ্রকাশিত: ${missing.slice(0, 5).join(', ')})`,
    };
  }

  const byId = new Map((docs as any[]).map((d) => [d.sourceId, d]));
  return { ok: true, docs: unique.map((id) => byId.get(id)) };
}

export async function pickVerifiedLiveQuestions(
  examTrack: string,
  seed: string,
  count = 20
): Promise<string[]> {
  await connectDb();
  const bankCat = resolveBankCategory(examTrack);

  let pool = (await QuestionBankItem.find(
    publishableLiveFilter(bankCat ? { category: bankCat } : {})
  )
    .select('sourceId subjectCanonical isPractice')
    .limit(500)
    .lean()) as any[];

  if (pool.length < count) {
    const extraPool = (await QuestionBankItem.find(
      publishableLiveFilter({ sourceId: { $nin: pool.map((p) => p.sourceId) } })
    )
      .select('sourceId subjectCanonical isPractice')
      .limit(300)
      .lean()) as any[];
    pool = [...pool, ...extraPool];
  }

  if (pool.length < count) {
    throw new Error(`যাচাইকৃত প্রশ্নের সংখ্যা ২০টির কম (পাওয়া গেছে: ${pool.length})`);
  }

  const sorted = seededSort(pool, seed, (item) => item.sourceId);

  // Spread across subjects first so the 20Q mock is balanced, then fill remaining.
  const picked: string[] = [];
  const used = new Set<string>();
  const perSubjectCount = new Map<string, number>();

  for (const item of sorted) {
    if (picked.length >= count) break;
    const subj = item.subjectCanonical || 'general';
    const current = perSubjectCount.get(subj) || 0;
    if (current < 4) {
      picked.push(item.sourceId);
      used.add(item.sourceId);
      perSubjectCount.set(subj, current + 1);
    }
  }
  for (const item of sorted) {
    if (picked.length >= count) break;
    if (!used.has(item.sourceId)) {
      picked.push(item.sourceId);
      used.add(item.sourceId);
    }
  }

  return picked;
}

export function formatLiveQuestionLabel(doc: any): {
  sourceType: 'py' | 'practice';
  sourceLabelBn: string;
  examTagBn: string;
  sourceName: string;
} {
  if (doc?.isPractice) {
    return {
      sourceType: 'practice',
      sourceLabelBn: 'অনুশীলন প্রশ্ন',
      examTagBn: '',
      sourceName: '',
    };
  }
  const examPart = doc?.exam ? String(doc.exam).trim() : '';
  const yearPart = doc?.year ? toBnDigits(doc.year) : '';
  return {
    sourceType: 'py',
    sourceLabelBn: 'বিগত প্রশ্ন',
    examTagBn: [examPart, yearPart].filter(Boolean).join(' · '),
    sourceName: doc?.sourceName ? String(doc.sourceName).trim() : '',
  };
}

export function buildLiveAnnouncementData(mock: Pick<
  ILiveMock,
  'slug' | 'title' | 'examTrack' | 'scheduledDate' | 'scheduledTime' | 'durationMinutes' | 'negativeMark' | 'questionIds'
>) {
  const trackLabelBn = resolveTrackLabelBn(mock.examTrack);
  const dateBn = dhakaDateLabelFromStr(mock.scheduledDate, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const timeBn = toBnDigits(mock.scheduledTime);
  const qCountBn = toBnDigits(mock.questionIds?.length || 20);
  const durationBn = toBnDigits(mock.durationMinutes);
  const negBn = toBnDigits(mock.negativeMark.toFixed(2));
  const url = `https://growwithowl.com/live?mock=${encodeURIComponent(mock.slug)}`;

  const headlineBn = `আজকের পরীক্ষা: ${mock.title}`;
  const bodyBn = [
    `📝 ${mock.title} (${trackLabelBn})`,
    `📅 তারিখ: ${dateBn} · সময়: রাত/সন্ধ্যা ${timeBn} (বাংলাদেশ সময়)`,
    `⏱ প্রশ্ন: ${qCountBn}টি যাচাইকৃত প্রশ্ন · সময়: ${durationBn} মিনিট · নেগেটিভ মার্ক: -${negBn}`,
    `✅ পরীক্ষা শুরু হওয়ার আগে রিমাইন্ডার নিয়ে রাখুন এবং নির্দিষ্ট সময়ে লাইভে অংশ নিন:`,
    url,
  ].join('\n');

  return {
    slug: mock.slug,
    title: mock.title,
    examTrack: mock.examTrack,
    trackLabelBn,
    scheduledDate: mock.scheduledDate,
    scheduledTime: mock.scheduledTime,
    questionCount: mock.questionIds?.length || 20,
    durationMinutes: mock.durationMinutes,
    negativeMark: mock.negativeMark,
    url,
    headlineBn,
    bodyBn,
  };
}

export async function syncAnnouncementToPostLog(mock: ILiveMock) {
  const announcement = buildLiveAnnouncementData(mock);
  const existing = await DailyData.findOne({
    date: mock.scheduledDate,
    type: 'post-log',
  }).lean();

  const existingPayload =
    existing && typeof existing.payload === 'object' && existing.payload !== null
      ? (existing.payload as Record<string, any>)
      : {};

  const prevLiveMocks: any[] = Array.isArray(existingPayload.liveMocks)
    ? existingPayload.liveMocks.filter((item: any) => item?.slug !== mock.slug)
    : [];

  const nextPayload = {
    ...existingPayload,
    syncedAt: new Date().toISOString(),
    liveMocks: [
      ...prevLiveMocks,
      {
        ...announcement,
        status: mock.status,
        customAnnouncementBn: mock.announcementTextBn || announcement.bodyBn,
        updatedAt: new Date().toISOString(),
      },
    ],
  };

  await DailyData.findOneAndUpdate(
    { date: mock.scheduledDate, type: 'post-log' },
    { $set: { status: 'active', payload: nextPayload } },
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  return announcement;
}

export function resolveDeviceToken(req: NextRequest): { token: string; isNew: boolean } {
  const headerToken = (req.headers.get('x-live-device-token') || '').trim();
  if (headerToken && /^[a-zA-Z0-9._-]{8,80}$/.test(headerToken)) {
    return { token: headerToken, isNew: false };
  }
  const cookieToken = (req.cookies.get(LIVE_DEVICE_COOKIE)?.value || '').trim();
  if (cookieToken && /^[a-zA-Z0-9._-]{8,80}$/.test(cookieToken)) {
    return { token: cookieToken, isNew: false };
  }
  return { token: `ldev_${crypto.randomUUID()}`, isNew: true };
}

export function attachDeviceCookie(res: NextResponse, token: string, isNew: boolean) {
  if (!isNew) return res;
  res.cookies.set(LIVE_DEVICE_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24 * 90,
  });
  return res;
}

export async function findParticipantAttempt(
  mockId: mongoose.Types.ObjectId | string,
  userEmail: string | null,
  deviceToken: string
): Promise<ILiveMockAttempt | null> {
  const or: Record<string, unknown>[] = [];
  if (userEmail) or.push({ userEmail: userEmail.toLowerCase().trim() });
  if (deviceToken) or.push({ deviceToken });
  if (or.length === 0) return null;

  const attempt = await LiveMockAttempt.findOne({ mockId, $or: or });
  if (attempt && userEmail && !attempt.userEmail) {
    const emailTaken = await LiveMockAttempt.exists({
      mockId,
      userEmail: userEmail.toLowerCase().trim(),
      _id: { $ne: attempt._id },
    });
    if (!emailTaken) {
      attempt.userEmail = userEmail.toLowerCase().trim();
      await attempt.save().catch(() => {});
    }
  }
  return attempt;
}

export async function buildLiveReview(
  questionOrder: string[],
  answers: Array<{ sourceId: string; selectedIndex: number }>
) {
  const docs = (await QuestionBankItem.find({
    sourceId: { $in: questionOrder },
  }).lean()) as any[];

  const docById = new Map(docs.map((d) => [d.sourceId, d]));
  const answerById = new Map((answers || []).map((a) => [a.sourceId, a.selectedIndex]));

  return questionOrder
    .map((sourceId, index) => {
      const doc = docById.get(sourceId);
      if (!doc) return null;
      const selectedIndex = answerById.has(sourceId) ? answerById.get(sourceId)! : -1;
      const correctIndex =
        doc.answerIndex >= 0 ? doc.answerIndex : doc.options.indexOf(doc.correctAnswer);
      const isCorrect =
        selectedIndex < 0 ? null : selectedIndex === correctIndex;
      const labelMeta = formatLiveQuestionLabel(doc);

      const topicLabel =
        doc.topicLabelBn ||
        getTopicLabelBn(doc.topicCanonical || doc.topic) ||
        topicDisplayLabel(getPrepareTopic(doc.topicCanonical), '');

      return {
        index,
        sourceId,
        question: doc.question,
        options: doc.options,
        selectedIndex,
        correctIndex,
        correctAnswer: doc.correctAnswer,
        isCorrect,
        explanationBn: doc.explanationBn || doc.explanation || '',
        topicLabelBn: topicLabel,
        subjectLabelBn: doc.subjectLabelBn || '',
        ...labelMeta,
      };
    })
    .filter(Boolean);
}

export async function computeLiveMerit(
  mockId: mongoose.Types.ObjectId | string,
  currentAttemptId?: string | null
) {
  const submitted = (await LiveMockAttempt.find({
    mockId,
    status: 'submitted',
  })
    .select('_id netScore correct wrong blank timeSeconds submittedAt meritOptIn displayName')
    .sort({ netScore: -1, timeSeconds: 1, submittedAt: 1 })
    .lean()) as any[];

  const totalParticipants = submitted.length;
  let privateRank: number | null = null;
  const meritList: Array<{
    rank: number;
    displayName: string;
    netScore: number;
    correct: number;
    wrong: number;
    timeSeconds: number;
    isSelf: boolean;
  }> = [];

  submitted.forEach((row, idx) => {
    const rank = idx + 1;
    const isSelf = Boolean(currentAttemptId && String(row._id) === String(currentAttemptId));
    if (isSelf) privateRank = rank;

    if (row.meritOptIn && row.displayName) {
      if (meritList.length < 50) {
        meritList.push({
          rank,
          displayName: row.displayName,
          netScore: row.netScore,
          correct: row.correct,
          wrong: row.wrong,
          timeSeconds: row.timeSeconds,
          isSelf,
        });
      }
    }
  });

  return {
    totalParticipants,
    privateRank,
    meritList,
  };
}
