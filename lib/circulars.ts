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
};

/** Whole days remaining, clamped to 0 - never negative. */
export function daysLeftFrom(date: Date | string | null | undefined, now: Date = new Date()): number | null {
  if (!date) return null;
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const ms = d.getTime() - now.getTime();
  return ms <= 0 ? 0 : Math.ceil(ms / (1000 * 60 * 60 * 24));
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

/**
 * Move past-deadline open circulars to `closed`.
 * Called lazily on read - no cron needed for correctness.
 */
export async function closeExpiredCirculars(): Promise<number> {
  const res = await Circular.updateMany(
    { status: 'open', deadline: { $ne: null, $lt: new Date() } },
    { $set: { status: 'closed' } }
  );
  return res.modifiedCount || 0;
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
