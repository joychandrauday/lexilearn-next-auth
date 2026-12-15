import { NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import FocusTopic from '../../../../lib/models/FocusTopic';

export const dynamic = 'force-dynamic';

/** Lightweight topic-title catalog (homepage daily-topic preview). */
export async function GET() {
  try {
    await connectDb();
    const docs = await FocusTopic.find({})
      .select('topicNumber title titleBn')
      .sort({ topicNumber: 1 })
      .lean();
    const topics = (docs as any[]).map((t) => ({
      topicNumber: t.topicNumber,
      title: t.title,
      titleBn: t.titleBn || '',
    }));
    return NextResponse.json({ success: true, topics });
  } catch (err: any) {
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error', topics: [] },
      { status: 500 }
    );
  }
}
