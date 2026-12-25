import { NextResponse } from 'next/server';
import { getCachedFocusTopics } from '../../../../lib/focus-writing-cache';

/** Lightweight cached topic-title catalog (homepage daily-topic preview). */
export async function GET() {
  try {
    const docs = await getCachedFocusTopics();
    const topics = docs.map((t: any) => ({
      topicNumber: t.topicNumber,
      title: t.title,
      titleBn: t.titleBn || '',
    }));
    return NextResponse.json(
      { success: true, topics },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
        },
      }
    );
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error', topics: [] },
      { status: 500 }
    );
  }
}
