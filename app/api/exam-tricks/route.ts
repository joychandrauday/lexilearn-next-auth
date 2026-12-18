import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../lib/db';
import ExamTrick from '../../../lib/models/ExamTrick';
import {
  ExamTrickDTO,
  ExamTrickSubject,
  getDailyFeaturedIndex,
  getDhakaDateStr,
  validatePublicTrick,
} from '../../../lib/exam-tricks/helpers';
import { AUDITED_EXAM_TRICKS, TOP_6_FALLBACK_TRICKS } from '../../../lib/exam-tricks/seed-data';

interface CacheEntry {
  data: {
    date: string;
    featuredId: string;
    totalCount: number;
    activeSubjectCount: number;
    subjectCounts: Record<'all' | ExamTrickSubject, number>;
    tricks: ExamTrickDTO[];
    concepts: ExamTrickDTO[];
  };
  timestamp: number;
}

const memoryCache = new Map<string, CacheEntry>();
const CACHE_TTL_MS = 5 * 60 * 1000;

export function invalidateExamTricksCache() {
  memoryCache.clear();
}

function buildResponsePayload(
  allTricks: ExamTrickDTO[],
  dateStr: string,
  subjectFilter: string | null
) {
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

export async function GET(req: NextRequest) {
  const sp = new URL(req.url).searchParams;
  const dateParam = sp.get('date');
  const dateStr =
    dateParam && /^\d{4}-\d{2}-\d{2}$/.test(dateParam) ? dateParam : getDhakaDateStr();
  const subjectFilter = sp.get('subject') || 'all';
  const cacheKey = `${dateStr}::${subjectFilter}`;
  const now = Date.now();

  const hit = memoryCache.get(cacheKey);
  if (hit && now - hit.timestamp < CACHE_TTL_MS) {
    return NextResponse.json(
      {
        success: true,
        cached: true,
        ...hit.data,
        count: hit.data.tricks.length,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      }
    );
  }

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

    // If ExamTrick collection has not been seeded yet, use audited library
    const sourcePool = sanitized.length > 0 ? sanitized : AUDITED_EXAM_TRICKS;
    const payload = buildResponsePayload(sourcePool, dateStr, subjectFilter);

    memoryCache.set(cacheKey, { data: payload, timestamp: now });

    return NextResponse.json(
      {
        success: true,
        cached: false,
        source: sanitized.length > 0 ? 'db' : 'audited-static',
        ...payload,
        count: payload.tricks.length,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=600',
        },
      }
    );
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : 'Unknown error';
    console.warn('[ExamTricks API] Falling back to TOP_6_FALLBACK_TRICKS:', msg);
    const payload = buildResponsePayload(TOP_6_FALLBACK_TRICKS, dateStr, subjectFilter);
    return NextResponse.json({
      success: true,
      cached: false,
      fallback: true,
      ...payload,
      count: payload.tricks.length,
    });
  }
}
