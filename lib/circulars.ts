import { unstable_cache } from 'next/cache';
import { connectDb } from './db';
import Circular from './models/Circular';
import { todayDhaka } from './date-dhaka';

export const CIRCULAR_CATEGORY_LABEL_BN: Record<string, string> = {
  bcs: 'বিসিএস',
  bank: 'ব্যাংক',
  primary: 'প্রাইমারি',
  ntrca: 'এনটিআরসিএ',
  other: 'অন্যান্য',
};

export const CIRCULAR_CATEGORY_COLOR: Record<string, string> = {
  bcs: 'emerald',
  bank: 'blue',
  primary: 'amber',
  ntrca: 'purple',
  other: 'slate',
};

export const CIRCULAR_STATUS_LABEL_BN: Record<string, string> = {
  open: 'চলছে',
  closed: 'শেষ',
  result: 'ফল প্রকাশ',
  exam: 'পরীক্ষা',
  admit: 'প্রবেশপত্র',
};

/**
 * Whole calendar days remaining in Asia/Dhaka (27 Dec - 18 Dec = 9),
 * clamped to 0 - never negative.
 */
export function daysLeftFrom(date: Date | string | null | undefined, now: Date = new Date()): number | null {
  if (!date) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;

  const toDhakaDay = (value: Date) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Dhaka',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(value);

  const target = toDhakaDay(d);
  const today = toDhakaDay(now);
  if (target <= today) return 0;

  const [ty, tm, td] = target.split('-').map(Number);
  const [ny, nm, nd] = today.split('-').map(Number);
  const diff = Date.UTC(ty, tm - 1, td) - Date.UTC(ny, nm - 1, nd);
  return Math.round(diff / (1000 * 60 * 60 * 24));
}

/** Bangla date label in Asia/Dhaka, e.g. "১৫ ডিসেম্বর, ২০২৬". */
export function bnDate(date: Date | string | null | undefined): string {
  if (!date) return '';
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('bn-BD', {
    timeZone: 'Asia/Dhaka',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
}

let lastExpiredCheckAt = 0;
const EXPIRED_CHECK_INTERVAL_MS = 15 * 60 * 1000;

/**
 * Move past-deadline open circulars to `closed`.
 * Throttled so read paths never trigger an updateMany write on every request.
 */
export async function closeExpiredCirculars(force = false): Promise<number> {
  const now = Date.now();
  if (!force && now - lastExpiredCheckAt < EXPIRED_CHECK_INTERVAL_MS) {
    return 0;
  }
  lastExpiredCheckAt = now;
  const res = await Circular.updateMany(
    { status: 'open', deadline: { $ne: null, $lt: new Date() } },
    { $set: { status: 'closed' } }
  );
  return res.modifiedCount || 0;
}

const getCachedOpenCirculars = unstable_cache(
  async () => {
    await connectDb();
    await closeExpiredCirculars();
    const docs = await Circular.find({ status: { $in: ['open', 'exam'] } }).lean();
    return (docs as any[]).map((d) => ({
      ...d,
      _id: String(d._id),
      deadline: d.deadline ? new Date(d.deadline).toISOString() : null,
      examDate: d.examDate ? new Date(d.examDate).toISOString() : null,
      lastCheckedAt: d.lastCheckedAt ? new Date(d.lastCheckedAt).toISOString() : null,
      applyStart: d.applyStart ? new Date(d.applyStart).toISOString() : null,
      applyEnd: d.applyEnd ? new Date(d.applyEnd).toISOString() : null,
      createdAt: d.createdAt ? new Date(d.createdAt).toISOString() : null,
      updatedAt: d.updatedAt ? new Date(d.updatedAt).toISOString() : null,
    }));
  },
  ['public-open-circulars-v1'],
  { revalidate: 300 }
);

/** Cached public circular query (filters expired open items cleanly in memory). */
export async function getPublicCirculars(options?: {
  category?: string;
  includeClosed?: boolean;
  limit?: number;
}) {
  const category = options?.category || 'all';
  const includeClosed = Boolean(options?.includeClosed);
  const limit = options?.limit ?? 50;

  let docs: any[];
  if (!includeClosed) {
    const cached = await getCachedOpenCirculars();
    const today = todayDhaka();
    docs = cached.filter((d) => {
      if (d.status === 'open' && d.deadline) {
        const dl = new Intl.DateTimeFormat('en-CA', {
          timeZone: 'Asia/Dhaka',
          year: 'numeric',
          month: '2-digit',
          day: '2-digit',
        }).format(new Date(d.deadline));
        if (dl < today) return false;
      }
      if (category !== 'all' && d.category !== category) return false;
      return true;
    });
  } else {
    await connectDb();
    const filter: any = {};
    if (category !== 'all') filter.category = category;
    docs = (await Circular.find(filter).lean()) as any[];
  }

  return docs
    .map((d) => ({
      ...d,
      _id: String(d._id),
      daysLeft: daysLeftFrom(d.deadline),
      examDaysLeft: daysLeftFrom(d.examDate),
    }))
    .sort((a, b) => {
      const da = a.deadline ? new Date(a.deadline).getTime() : Infinity;
      const dbb = b.deadline ? new Date(b.deadline).getTime() : Infinity;
      return da - dbb;
    })
    .slice(0, limit);
}

/**
 * Upcoming verified exam dates for the Daily Capsule countdowns.
 * Only future examDates from tracked circulars - never hardcoded, never stale.
 */
export async function getUpcomingCountdowns(limit = 3) {
  const now = new Date();
  const docs = await Circular.find({
    status: { $in: ['open', 'exam'] },
    examDate: { $ne: null, $gt: now },
  })
    .sort({ examDate: 1 })
    .limit(limit)
    .lean();

  return (docs as any[]).map((d) => ({
    name: d.titleBn,
    targetDate: new Date(d.examDate).toISOString().slice(0, 10),
    badge: CIRCULAR_CATEGORY_LABEL_BN[d.category] || 'পরীক্ষা',
    color: CIRCULAR_CATEGORY_COLOR[d.category] || 'slate',
    daysLeft: daysLeftFrom(d.examDate) ?? 0,
  }));
}

/** Dhaka "today" for circular queries (kept here so all callers agree). */
export function circularToday(): string {
  return todayDhaka();
}
