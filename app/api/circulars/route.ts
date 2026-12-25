import { NextRequest, NextResponse } from 'next/server';
import {
  CIRCULAR_CATEGORY_LABEL_BN,
  CIRCULAR_STATUS_LABEL_BN,
  getPublicCirculars,
} from '../../../lib/circulars';

/**
 * Public circular list.
 * GET /api/circulars?category=bank&limit=3&all=1
 * Only human-verified entries exist in this collection: sourceUrl and
 * lastCheckedAt are required by the model.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const category = searchParams.get('category') || 'all';
    const includeClosed = searchParams.get('all') === '1';
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get('limit') || '50', 10)));

    const circulars = await getPublicCirculars({ category, includeClosed, limit });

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
