import { NextRequest, NextResponse } from 'next/server';
import { getTodayEdition, isValidDateStr } from '../../../lib/today';
import { todayDhaka } from '../../../lib/date-dhaka';

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const date = searchParams.get('date') || todayDhaka();
    if (!isValidDateStr(date)) {
      return NextResponse.json({ success: false, error: 'Invalid date' }, { status: 400 });
    }

    const payload = await getTodayEdition(date);
    return NextResponse.json(
      { success: true, ...payload },
      { headers: { 'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=600' } }
    );
  } catch (error: any) {
    console.error('GET /api/today error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
