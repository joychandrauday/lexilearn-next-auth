import { CanonicalExamId } from '../config/exams';

export const LAST_ACTIVITY_STORAGE_KEY = 'owlprep_last_activity';

export interface LastActivityRecord {
  labelBn: string;
  href: string;
  examId?: CanonicalExamId;
  updatedAt: string;
}

export function getLastActivity(): LastActivityRecord | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(LAST_ACTIVITY_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<LastActivityRecord>;
    if (!parsed?.labelBn || !parsed?.href) return null;
    return {
      labelBn: parsed.labelBn,
      href: parsed.href,
      examId: parsed.examId,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return null;
  }
}

export function recordLastActivity(entry: Omit<LastActivityRecord, 'updatedAt'>): void {
  if (typeof window === 'undefined') return;
  try {
    const payload: LastActivityRecord = {
      ...entry,
      updatedAt: new Date().toISOString(),
    };
    window.localStorage.setItem(LAST_ACTIVITY_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // ignore storage quota / privacy mode errors
  }
}
