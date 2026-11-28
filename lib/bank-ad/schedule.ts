export const DHAKA_TIMEZONE = 'Asia/Dhaka';

const DATE_STR_RE = /^\d{4}-\d{2}-\d{2}$/;

export function isValidDateStr(value: unknown): value is string {
  return typeof value === 'string' && DATE_STR_RE.test(value);
}

/**
 * Formats a Date as YYYY-MM-DD in Asia/Dhaka (UTC+6).
 */
export function getDhakaDateStr(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: DHAKA_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

function parseDateStrUTC(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d));
}

export function addDaysToDateStr(dateStr: string, days: number): string {
  const dt = parseDateStrUTC(dateStr);
  dt.setUTCDate(dt.getUTCDate() + days);
  return dt.toISOString().slice(0, 10);
}

export function diffCalendarDays(laterDateStr: string, earlierDateStr: string): number {
  const a = parseDateStrUTC(laterDateStr).getTime();
  const b = parseDateStrUTC(earlierDateStr).getTime();
  return Math.round((a - b) / 86400000);
}

export function formatDhakaCalendarDate(
  dateStr: string,
  options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }
): string {
  if (!isValidDateStr(dateStr)) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, 12, 0, 0));
  return dt.toLocaleDateString('bn-BD', { timeZone: DHAKA_TIMEZONE, ...options });
}

export interface BankAdSchedule {
  startDate: string;
  todayDate: string;
  currentDay: number;
  isTodayDayOff: boolean;
  totalDayOffs: number;
  dayOffDates: string[];
  endDate: string;
  dayCalendarDates: Record<number, string>;
}

/**
 * Computes currentDay, Day Off status, and shifted calendar dates (Day 1..60)
 * using Asia/Dhaka calendar dates. Each Day Off steps the routine back by 1 day
 * from that date onward.
 */
export function computeBankAdSchedule(
  startDate: string,
  dayOffDates: string[] = [],
  todayStr: string = getDhakaDateStr()
): BankAdSchedule {
  const start = isValidDateStr(startDate) ? startDate : todayStr;
  const uniqueDayOffs = Array.from(new Set((dayOffDates || []).filter(isValidDateStr))).sort();
  const dayOffSet = new Set(uniqueDayOffs);

  const elapsedCalendarDays = diffCalendarDays(todayStr, start) + 1;
  const dayOffsUpToToday = uniqueDayOffs.filter((d) => d >= start && d <= todayStr).length;
  const isTodayDayOff = dayOffSet.has(todayStr);

  const rawDay = elapsedCalendarDays - dayOffsUpToToday;
  const currentDay = Math.max(1, Math.min(60, Number.isNaN(rawDay) ? 1 : rawDay));

  const dayCalendarDates: Record<number, string> = {};
  let cursor = start;
  for (let day = 1; day <= 60; day++) {
    while (dayOffSet.has(cursor)) {
      cursor = addDaysToDateStr(cursor, 1);
    }
    dayCalendarDates[day] = cursor;
    cursor = addDaysToDateStr(cursor, 1);
  }

  return {
    startDate: start,
    todayDate: todayStr,
    currentDay,
    isTodayDayOff,
    totalDayOffs: uniqueDayOffs.filter((d) => d >= start).length,
    dayOffDates: uniqueDayOffs,
    endDate: dayCalendarDates[60],
    dayCalendarDates,
  };
}
