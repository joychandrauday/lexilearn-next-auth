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
