/**
 * Versioned exam blueprints (seed data in seed-data.json).
 *
 * Blueprints are data, never hardcoded logic: patterns change by circular,
 * so every blueprint carries version, source name/link and a last-checked
 * ("শেষ যাচাই") date. No source = never current/published.
 */
import seedData from './seed-data.json';
import { toBnDigits } from '../bn-digits';

export interface PrepareCategory {
  slug: string;
  labelBn: string;
  labelEn: string;
  order: number;
}

export interface PrepareTrack {
  categorySlug: string;
  slug: string;
  labelBn: string;
  stage?: 'preliminary' | 'written';
}

export interface BlueprintSubjectSeed {
  subjectKey: string;
  labelBn: string;
  marks: number;
  questionCount: number;
  topicSubjectKeys?: string[];
}

export interface BlueprintSeed {
  kind?: 'mcq' | 'written';
  trackSlug: string;
  categorySlug: string;
  version: number;
  effectiveFrom: string;
  totalMarks: number;
  totalQuestions: number;
  durationMinutes: number;
  negativeMark: number;
  passMark?: number;
  subjects: BlueprintSubjectSeed[];
  sourceName: string;
  sourceUrl: string;
  sourceNoteBn: string;
  lastCheckedAt: string;
  isCurrent: boolean;
}

export const PREPARE_CATEGORIES: PrepareCategory[] = seedData.categories as PrepareCategory[];
export const PREPARE_TRACKS: PrepareTrack[] = seedData.tracks as PrepareTrack[];
export const SEED_BLUEPRINTS: BlueprintSeed[] = seedData.blueprints as BlueprintSeed[];

export interface AssetLinkSeed {
  topicKey: string;
  resources: Array<{ labelBn: string; url: string }>;
}

export const SEED_ASSET_LINKS: AssetLinkSeed[] =
  (seedData as any).assetLinks || [];

export function getCategory(categorySlug?: string | null): PrepareCategory | null {
  if (!categorySlug) return null;
  return PREPARE_CATEGORIES.find((c) => c.slug === categorySlug) || null;
}

export function getTracksForCategory(categorySlug: string): PrepareTrack[] {
  return PREPARE_TRACKS.filter((t) => t.categorySlug === categorySlug && t.stage !== 'written');
}

export function getWrittenTracksForCategory(categorySlug: string): PrepareTrack[] {
  return PREPARE_TRACKS.filter((t) => t.categorySlug === categorySlug && t.stage === 'written');
}

export function getTrack(trackSlug?: string | null): PrepareTrack | null {
  if (!trackSlug) return null;
  return PREPARE_TRACKS.find((t) => t.slug === trackSlug) || null;
}

export function getDefaultTrackSlug(categorySlug: string): string | null {
  return getTracksForCategory(categorySlug)[0]?.slug || null;
}

/** Current blueprint for a track from seed data (DB overrides when present). */
export function getSeedBlueprint(trackSlug?: string | null): BlueprintSeed | null {
  if (!trackSlug) return null;
  return (
    SEED_BLUEPRINTS.find((b) => b.trackSlug === trackSlug && b.isCurrent) ||
    SEED_BLUEPRINTS.find((b) => b.trackSlug === trackSlug) ||
    null
  );
}

/** Ordered subjects a blueprint section draws questions from. */
export function sourceSubjectKeys(subject: BlueprintSubjectSeed): string[] {
  return subject.topicSubjectKeys?.length ? subject.topicSubjectKeys : [subject.subjectKey];
}

/** Structural validation shared by seed scripts and the admin preview. */
export function validateBlueprintSeed(b: BlueprintSeed): string[] {
  const errors: string[] = [];
  const marks = b.subjects.reduce((s, x) => s + x.marks, 0);
  const questions = b.subjects.reduce((s, x) => s + x.questionCount, 0);
  if (marks !== b.totalMarks) errors.push(`${b.trackSlug}: subject marks ${marks} != totalMarks ${b.totalMarks}`);
  if (questions !== b.totalQuestions)
    errors.push(`${b.trackSlug}: subject questions ${questions} != totalQuestions ${b.totalQuestions}`);
  if (b.isCurrent && !b.sourceUrl) errors.push(`${b.trackSlug}: isCurrent without sourceUrl`);
  if (b.isCurrent && !b.lastCheckedAt) errors.push(`${b.trackSlug}: isCurrent without lastCheckedAt`);
  if (!b.sourceName) errors.push(`${b.trackSlug}: missing sourceName`);
  return errors;
}

export function validateAllSeedBlueprints(): string[] {
  return SEED_BLUEPRINTS.flatMap(validateBlueprintSeed);
}

/** "শেষ যাচাই: ১৫ ডিসেম্বর ২০২৬" style label (Bangla numerals). */
export function formatLastCheckedBn(iso?: string | Date | null): string {
  if (!iso) return '';
  const d = typeof iso === 'string' ? new Date(`${iso}T12:00:00+06:00`) : iso;
  if (Number.isNaN(d.getTime())) return '';
  const label = new Intl.DateTimeFormat('bn-BD', {
    timeZone: 'Asia/Dhaka',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
  return `শেষ যাচাই: ${label}`;
}

export const PRIORITY_LABEL_BN: Record<string, string> = {
  high: 'সবচেয়ে বেশি আসে',
  regular: 'নিয়মিত আসে',
  occasional: 'মাঝে মাঝে আসে',
};

export function bn(n: number): string {
  return toBnDigits(n);
}

/** Negative mark display: 0.5 -> −০.৫, 0.25 -> −০.২৫, 0 -> নেই */
export function formatNegativeBn(negativeMark: number): string {
  if (!negativeMark) return 'নেই';
  const s = String(negativeMark).replace('.', '.');
  return `−${toBnDigits(s)}`;
}
