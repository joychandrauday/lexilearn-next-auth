/**
 * Weekly mock rotation (Phase 6): every Dhaka week features one mock set
 * number (1–3) so return visits have a fresh-feeling target while sets stay
 * deterministic per slug.
 */

export function isoWeekNumber(date: Date): number {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = (d.getUTCDay() + 6) % 7; // Mon=0 ... Sun=6
  d.setUTCDate(d.getUTCDate() - dayNum + 3); // Thursday of this week
  const firstThursday = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const fDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - fDayNum + 3);
  return 1 + Math.round((d.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
}

/** Featured set number (1–3) for a Dhaka date string YYYY-MM-DD (default: today). */
export function weeklyMockSetNumber(dateStr?: string): number {
  const d = dateStr ? new Date(`${dateStr}T12:00:00+06:00`) : new Date();
  const week = isoWeekNumber(d);
  const year = d.getUTCFullYear();
  return ((year * 53 + week) % 3) + 1;
}
