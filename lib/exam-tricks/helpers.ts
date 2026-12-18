import {
  formatLatexToPlainMath,
  hasBalancedDelimiters,
  hasStrayLatexCommands,
  normalizeFormulaForDedup,
} from '../math/format-math';

export type ExamTrickSubject = 'math' | 'english' | 'bangla' | 'gk' | 'banking';
export type ExamTrickStatus = 'draft' | 'published' | 'archived';

export interface ExamTrickTagDTO {
  exam: string;
  year?: string;
  source?: string;
}

export interface ExamTrickExampleDTO {
  question: string;
  solution: string;
}

export interface ExamTrickDTO {
  id: string;
  titleBn: string;
  titleEn: string;
  subject: ExamTrickSubject;
  examTags: ExamTrickTagDTO[];
  practice: boolean;
  latex: string;
  plain: string;
  whenToUse: string;
  example: ExamTrickExampleDTO;
  trap: string;
  hookQuestion?: string;
  options?: string[];
  correctIndex?: number;
  whyLine?: string;
  trapLine?: string;
  repeatVerified?: boolean;
  redirectUrl: string;
  status: ExamTrickStatus;
  publishDate: string;
  source: string;
  updatedAt?: string;
}

export const SUBJECT_FILTERS: Array<{ key: 'all' | ExamTrickSubject; labelBn: string }> = [
  { key: 'all', labelBn: 'সব' },
  { key: 'math', labelBn: 'গণিত' },
  { key: 'banking', labelBn: 'ব্যাংকিং' },
  { key: 'english', labelBn: 'ইংরেজি' },
  { key: 'bangla', labelBn: 'বাংলা' },
  { key: 'gk', labelBn: 'GK' },
];

export const SUBJECT_LABEL_MAP: Record<ExamTrickSubject, string> = {
  math: 'গণিত',
  banking: 'ব্যাংকিং',
  english: 'ইংরেজি',
  bangla: 'বাংলা',
  gk: 'GK',
};

export const SUBJECT_DOT_MAP: Record<ExamTrickSubject, string> = {
  math: 'bg-teal-700',
  banking: 'bg-amber-600',
  english: 'bg-indigo-700',
  bangla: 'bg-emerald-700',
  gk: 'bg-stone-700',
};

export function getDhakaDateStr(date: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dhaka',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

/**
 * Deterministic day-wise rotation index from Asia/Dhaka date string (YYYY-MM-DD).
 * Uses UTC day-number of the Dhaka calendar date so every consecutive day
 * strictly rotates to the next concept across month/year boundaries.
 */
export function getDailyFeaturedIndex(length: number, dateStr: string): number {
  if (length <= 0) return 0;
  const parts = dateStr.split('-').map(Number);
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    const [y, m, d] = parts;
    const dayNumber = Math.floor(Date.UTC(y, m - 1, d) / 86_400_000);
    return ((dayNumber % length) + length) % length;
  }
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }
  return hash % length;
}

export function buildTrickNormalizedKey(titleEn: string, latexOrPlain: string): string {
  const normFormula = normalizeFormulaForDedup(latexOrPlain);
  const normTitle = titleEn
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
  return `${normFormula}::${normTitle}`;
}

export function validateTrickFormulaAndPlain(
  latex: string,
  plainInput?: string
): { ok: true; latex: string; plain: string } | { ok: false; error: string } {
  const trimmedLatex = latex.trim();
  if (!trimmedLatex) {
    return { ok: false, error: 'Formula/rule (latex) cannot be empty' };
  }
  if (!hasBalancedDelimiters(trimmedLatex)) {
    return { ok: false, error: 'Formula has unbalanced parentheses or braces' };
  }

  const plain = (plainInput && plainInput.trim()) || formatLatexToPlainMath(trimmedLatex);
  if (!plain) {
    return { ok: false, error: 'Plain-text fallback cannot be empty' };
  }
  if (!hasBalancedDelimiters(plain)) {
    return { ok: false, error: 'Plain-text formula has unbalanced parentheses or braces' };
  }
  if (hasStrayLatexCommands(plain)) {
    return { ok: false, error: `Plain-text fallback contains stray LaTeX commands: "${plain}"` };
  }

  return { ok: true, latex: trimmedLatex, plain };
}

/**
 * Validates a trick DTO before rendering or returning publicly.
 * Returns null if broken so the caller can hide & log that single item without crashing.
 */
export function validatePublicTrick(item: Partial<ExamTrickDTO>): ExamTrickDTO | null {
  if (!item || !item.id || !item.titleBn || !item.latex || !item.whenToUse || !item.trap) {
    return null;
  }
  if (!item.example?.question || !item.example?.solution) {
    return null;
  }
  const check = validateTrickFormulaAndPlain(item.latex, item.plain);
  if ('error' in check) {
    console.warn(`[ExamTricks] Hiding broken trick "${item.id}": ${check.error}`);
    return null;
  }
  const hasVerifiedTags = Array.isArray(item.examTags) && item.examTags.length > 0;
  return {
    id: item.id,
    titleBn: item.titleBn,
    titleEn: item.titleEn || item.titleBn,
    subject: (item.subject as ExamTrickSubject) || 'math',
    examTags: hasVerifiedTags ? item.examTags! : [],
    practice: hasVerifiedTags ? Boolean(item.practice) : true,
    latex: check.latex,
    plain: check.plain,
    whenToUse: item.whenToUse,
    example: item.example,
    trap: item.trap,
    hookQuestion: item.hookQuestion,
    options: Array.isArray(item.options) && item.options.length >= 2 ? item.options : undefined,
    correctIndex: typeof item.correctIndex === 'number' ? item.correctIndex : undefined,
    whyLine: item.whyLine,
    trapLine: item.trapLine,
    repeatVerified: Boolean(item.repeatVerified),
    redirectUrl: item.redirectUrl || '/prepare',
    status: item.status || 'published',
    publishDate: item.publishDate || '2026-12-01',
    source: item.source || 'OwlPrep Editorial',
    updatedAt: item.updatedAt,
  };
}
