import { unstable_cache } from 'next/cache';
import { connectDb } from '../db';
import ExamTrick from '../models/ExamTrick';
import {
  ExamTrickDTO,
  ExamTrickSubject,
  getDailyFeaturedIndex,
  getDhakaDateStr,
  validatePublicTrick,
} from './helpers';
import { AUDITED_EXAM_TRICKS, TOP_6_FALLBACK_TRICKS } from './seed-data';

export interface PublicExamTricksPayload {
  date: string;
  featuredId: string;
  totalCount: number;
  activeSubjectCount: number;
  subjectCounts: Record<'all' | ExamTrickSubject, number>;
  tricks: ExamTrickDTO[];
  concepts: ExamTrickDTO[];
  source?: string;
  fallback?: boolean;
}

export function buildExamTricksPayload(
  allTricks: ExamTrickDTO[],
  dateStr: string,
  subjectFilter: string | null
): PublicExamTricksPayload {
  const subjectCounts: Record<'all' | ExamTrickSubject, number> = {
    all: allTricks.length,
    math: 0,
    banking: 0,
    english: 0,
    bangla: 0,
    gk: 0,
  };

  for (const t of allTricks) {
    if (t.subject in subjectCounts) {
      subjectCounts[t.subject]++;
    }
  }

  const featuredIdx = getDailyFeaturedIndex(allTricks.length, dateStr);
  const featuredId = allTricks[featuredIdx]?.id || allTricks[0]?.id || '';
  const activeSubjectCount = Object.entries(subjectCounts).filter(
    ([k, v]) => k !== 'all' && v > 0
  ).length;

  const filtered =
    subjectFilter && subjectFilter !== 'all'
      ? allTricks.filter((t) => t.subject === subjectFilter)
      : allTricks;

  return {
    date: dateStr,
    featuredId,
    totalCount: allTricks.length,
    activeSubjectCount,
    subjectCounts,
    tricks: filtered,
    concepts: filtered,
  };
}

const getCachedExamTricks = unstable_cache(
  async (dateStr: string, subjectFilter: string): Promise<PublicExamTricksPayload> => {
    try {
      await connectDb();
      const docs = await ExamTrick.find({
        status: 'published',
        publishDate: { $lte: dateStr },
      })
        .sort({ publishDate: -1, createdAt: 1 })
        .lean();

      const sanitized: ExamTrickDTO[] = [];
      for (const d of docs) {
        const valid = validatePublicTrick({
          id: d.id,
          titleBn: d.titleBn,
          titleEn: d.titleEn,
          subject: d.subject,
          examTags: d.examTags,
          practice: d.practice,
          latex: d.latex,
          plain: d.plain,
          whenToUse: d.whenToUse,
          example: d.example,
          trap: d.trap,
          hookQuestion: d.hookQuestion,
          options: d.options,
          correctIndex: d.correctIndex,
          whyLine: d.whyLine,
          trapLine: d.trapLine,
          repeatVerified: Boolean(d.repeatVerified),
          redirectUrl: d.redirectUrl,
          status: d.status,
          publishDate: d.publishDate,
          source: d.source,
          updatedAt: d.updatedAt ? new Date(d.updatedAt).toISOString() : undefined,
        });
        if (valid) sanitized.push(valid);
      }

      const sourcePool = sanitized.length > 0 ? sanitized : AUDITED_EXAM_TRICKS;
      const payload = buildExamTricksPayload(sourcePool, dateStr, subjectFilter);
      return {
        ...payload,
        source: sanitized.length > 0 ? 'db' : 'audited-static',
      };
    } catch {
      const payload = buildExamTricksPayload(TOP_6_FALLBACK_TRICKS, dateStr, subjectFilter);
      return { ...payload, fallback: true };
    }
  },
  ['public-exam-tricks-v1'],
  { revalidate: 300 }
);

export async function getPublicExamTricks(
  dateParam?: string | null,
  subjectFilter = 'all'
): Promise<PublicExamTricksPayload> {
  const dateStr =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : getDhakaDateStr();
  return getCachedExamTricks(dateStr, subjectFilter);
}
