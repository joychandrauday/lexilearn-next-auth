// All "today" calculations must use Asia/Dhaka, never UTC toISOString().
// Bug found 9 Dec 2026: the Daily Capsule used new Date().toISOString(),
// so at 00:49 +06 on 9 Dec the UTC date was still 8 Dec.
const TIME_ZONE = 'Asia/Dhaka';

export function todayDhaka(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function yesterdayDhaka(date: Date = new Date()): string {
  const d = new Date(date);
  d.setDate(d.getDate() - 1);
  return todayDhaka(d);
}

export function dhakaDateLabel(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('bn-BD', {
    timeZone: TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/** Bangla label for a YYYY-MM-DD Dhaka calendar date (noon +06 avoids DST/UTC drift). */
export function dhakaDateLabelFromStr(
  dateStr: string,
  options: Intl.DateTimeFormatOptions = {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }
): string {
  return new Intl.DateTimeFormat('bn-BD', { timeZone: TIME_ZONE, ...options }).format(
    new Date(`${dateStr}T12:00:00+06:00`)
  );
}

export function isValidDateStr(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

export function monthDayOf(dateStr: string): string {
  return dateStr.slice(5);
}

export function addDays(dateStr: string, days: number): string {
  const d = new Date(`${dateStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** ISO week key (YYYY-Www) in Asia/Dhaka for weekly streak-freeze & leaderboard. */
export function dhakaWeekKey(date: Date = new Date()): string {
  const dateStr = todayDhaka(date);
  const d = new Date(`${dateStr}T00:00:00Z`);
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

/**
 * Weekly cohort window in Asia/Dhaka resetting every Saturday 00:00 +06.
 * Saturday (6) -> 0 days back; Sunday (0) -> 1 day back; ...; Friday (5) -> 6 days back.
 */
export function dhakaSaturdayWeekRange(date: Date = new Date()) {
  const dateStr = todayDhaka(date);
  const d = new Date(`${dateStr}T00:00:00Z`);
  const day = d.getUTCDay(); // 0=Sun .. 6=Sat
  const daysSinceSaturday = (day + 1) % 7;
  const weekStart = addDays(dateStr, -daysSinceSaturday);
  const weekEnd = addDays(weekStart, 6);
  const weekStartAt = new Date(`${weekStart}T00:00:00+06:00`);
  return {
    weekStart,
    weekEnd,
    weekStartAt,
    weekKey: weekStart,
  };
}
