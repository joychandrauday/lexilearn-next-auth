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

const BN_TO_EN_DIGIT: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function extractNumericTokens(text: string): string[] {
  if (!text) return [];
  const ascii = text.replace(/[০-৯]/g, (d) => BN_TO_EN_DIGIT[d] || d).replace(/,/g, '');
  const matches = ascii.match(/\d+(?:\.\d+)?/g);
  return matches ? Array.from(new Set(matches)) : [];
}

/**
 * Ensures the interactive hookQuestion does not repeat the exact same numbers or text
 * as the worked example (which would spoil the answer before the user attempts it).
 */
export function validateHookNotSpoiledByExample(
  example: { question?: string; solution?: string } | undefined,
  hookQuestion: string | undefined
): { ok: true } | { ok: false; error: string } {
  if (!hookQuestion || !example?.question) return { ok: true };
  const norm = (s: string) => s.replace(/\s+/g, ' ').trim().toLowerCase();
  if (norm(example.question) === norm(hookQuestion)) {
    return { ok: false, error: 'hookQuestion must not be identical to example.question' };
  }
  const exNums = extractNumericTokens(`${example.question} ${example.solution || ''}`);
  const hookNums = extractNumericTokens(hookQuestion);
  if (exNums.length >= 2 && hookNums.length >= 2) {
    const overlap = hookNums.filter((n) => exNums.includes(n));
    if (overlap.length === hookNums.length) {
      return {
        ok: false,
        error: `hookQuestion reuses the same numbers as example (${overlap.join(', ')})`,
      };
    }
  }
  return { ok: true };
}

const ORDERED_SUBJECTS: ExamTrickSubject[] = ['math', 'banking', 'english', 'bangla', 'gk'];

/**
 * Picks up to 5 slider concepts starting with today's featured concept,
 * then ensuring one concept from each of the 5 subjects (math, banking, english, bangla, gk).
 */
export function pickDiverseSliderConcepts(
  concepts: ExamTrickDTO[],
  featuredId: string,
  maxCount = 5
): ExamTrickDTO[] {
  if (concepts.length === 0) return [];
  const startIdx = Math.max(
    0,
    concepts.findIndex((c) => c.id === featuredId)
  );
  const featured = concepts[startIdx];
  const picked: ExamTrickDTO[] = [featured];
  const usedIds = new Set<string>([featured.id]);
  const usedSubjects = new Set<ExamTrickSubject>([featured.subject]);

  // Rotate remaining subjects deterministically based on startIdx
  const remainingSubjects = ORDERED_SUBJECTS.filter((s) => !usedSubjects.has(s));
  for (const subj of remainingSubjects) {
    if (picked.length >= maxCount) break;
    const pool = concepts.filter((c) => c.subject === subj && !usedIds.has(c.id));
    if (pool.length > 0) {
      const choice = pool[startIdx % pool.length];
      picked.push(choice);
      usedIds.add(choice.id);
      usedSubjects.add(subj);
    }
  }

  // Fill any remaining slots if fewer than 5 subjects exist in pool
  for (let i = 1; i < concepts.length && picked.length < maxCount; i++) {
    const cand = concepts[(startIdx + i) % concepts.length];
    if (!usedIds.has(cand.id)) {
      picked.push(cand);
      usedIds.add(cand.id);
    }
  }

  return picked;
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
