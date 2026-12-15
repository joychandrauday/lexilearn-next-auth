import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../lib/db';
import Circular from '../../../lib/models/Circular';
import {
  CIRCULAR_CATEGORY_LABEL_BN,
  CIRCULAR_STATUS_LABEL_BN,
  closeExpiredCirculars,
  daysLeftFrom,
} from '../../../lib/circulars';

/**
 * Public circular list.
 * GET /api/circulars?category=bank&limit=3&all=1
 * Only human-verified entries exist in this collection: sourceUrl and
 * lastCheckedAt are required by the model.
 */
export async function GET(req: NextRequest) {
  try {
    await connectDb();
    await closeExpiredCirculars();

    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category') || 'all';
    const includeClosed = searchParams.get('all') === '1';
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));

    const filter: any = includeClosed ? {} : { status: { $in: ['open', 'exam'] } };
    if (category !== 'all') filter.category = category;

    const docs = await Circular.find(filter).lean();
    const circulars = (docs as any[])
      .map((d) => ({
        ...d,
        daysLeft: daysLeftFrom(d.deadline),
        examDaysLeft: daysLeftFrom(d.examDate),
      }))
      .sort((a, b) => {
        const da = a.deadline ? new Date(a.deadline).getTime() : Infinity;
        const dbb = b.deadline ? new Date(b.deadline).getTime() : Infinity;
        return da - dbb;
      })
      .slice(0, limit);

    return NextResponse.json(
      {
        success: true,
        circulars,
        categories: CIRCULAR_CATEGORY_LABEL_BN,
        statuses: CIRCULAR_STATUS_LABEL_BN,
      },
      { headers: { 'Cache-Control': 'public, s-maxage=600, stale-while-revalidate=120' } }
    );
  } catch (error: any) {
    console.error('GET /api/circulars error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
