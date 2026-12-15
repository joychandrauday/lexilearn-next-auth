import { NextResponse } from 'next/server';
import { getTodayEdition } from '../../../../lib/today';
import { todayDhaka } from '../../../../lib/date-dhaka';

/**
 * Tiny payload for the first-visit banner (must stay < 5KB).
 * GET /api/today/banner
 */
export async function GET() {
  try {
    const date = todayDhaka();
    const payload = await getTodayEdition(date);
    const firstEvent = payload.events[0];
    const firstQuestion = payload.questions[0];

    return NextResponse.json(
      {
        success: true,
        date,
        headlineBn: firstEvent?.titleBn || 'আজকের দিন',
        eventSummaryBn: firstEvent?.summaryBn || '',
        eventCount: payload.events.length,
        questionCount: payload.totalQuestions,
        teaserStem: firstQuestion?.question
          ? String(firstQuestion.question).slice(0, 160)
          : '',
      },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=600' } }
    );
  } catch (error: any) {
    console.error('GET /api/today/banner error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
