import { NextRequest, NextResponse } from 'next/server';
import { queryPapersCatalog } from '../../../lib/prepare/papers';

/**
 * GET /api/papers?exam=all&year=all&q=&page=1&limit=24
 * Paginated & searchable catalog of verified previous-year question papers.
 */
export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const result = await queryPapersCatalog({
      exam: searchParams.get('exam') || 'all',
      year: searchParams.get('year') || 'all',
      q: searchParams.get('q') || '',
      page: Number(searchParams.get('page')) || 1,
      limit: Number(searchParams.get('limit')) || 24,
    });

    return NextResponse.json(
      { success: true, ...result },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=300, stale-while-revalidate=3600',
        },
      }
    );
  } catch (error: any) {
    console.error('GET /api/papers error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Server error' },
      { status: 500 }
    );
  }
}
