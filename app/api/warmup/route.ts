import { NextResponse } from 'next/server';
import { todayDhaka } from '../../../lib/date-dhaka';
import { getChallengeQuestions, getOrCreateDailyChallenge } from '../../../lib/daily-10';
import {
  getCachedBankAdBlocks,
  getCachedBankAdSyllabusTopics,
} from '../../../lib/bank-ad/cache';
import { getCachedFocusTopics } from '../../../lib/focus-writing-cache';
import { getPublicCirculars } from '../../../lib/circulars';
import { getPublicExamTricks } from '../../../lib/exam-tricks/queries';
import { getPapersCatalog } from '../../../lib/prepare/papers';

export const dynamic = 'force-dynamic';

/**
 * GET /api/warmup
 * Pre-warms Next.js data caches for bb-ad, focus-writing, daily-10, home, and papers.
 */
export async function GET() {
  const startedAt = Date.now();
  const date = todayDhaka();

  const tasks: Array<[string, Promise<unknown>]> = [
    ['daily10:challenge', getOrCreateDailyChallenge(date)],
    ['daily10:questions', getChallengeQuestions(date)],
    ['bb-ad:blocks', getCachedBankAdBlocks()],
    ['bb-ad:syllabus', getCachedBankAdSyllabusTopics()],
    ['focus-writing:topics', getCachedFocusTopics()],
    ['home:circulars', getPublicCirculars({ limit: 3 })],
    ['home:exam-tricks', getPublicExamTricks()],
    ['papers:catalog', getPapersCatalog()],
  ];

  const settled = await Promise.allSettled(tasks.map(([, p]) => p));
  const summary = tasks.map(([name], idx) => ({
    name,
    ok: settled[idx].status === 'fulfilled',
  }));

  return NextResponse.json(
    {
      success: summary.every((s) => s.ok),
      durationMs: Date.now() - startedAt,
      warmed: summary,
    },
    {
      headers: {
        'Cache-Control': 'no-store',
      },
    }
  );
}
