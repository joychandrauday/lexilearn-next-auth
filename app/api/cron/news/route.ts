import { NextRequest, NextResponse } from 'next/server';
import { getDhakaDateAndHour, getOrSyncDailyNewsArchive } from '../../../../lib/scraper/newspaper-scraper';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

// Scheduled via vercel.json at 01:00 UTC (07:00 AM Asia/Dhaka)
export async function GET(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get('authorization');
  const isVercelCron = req.headers.get('x-vercel-cron') === '1';

  const isAuthorized =
    isVercelCron || (Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`);

  if (!isAuthorized) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const { dateStr } = getDhakaDateAndHour();
    const result = await getOrSyncDailyNewsArchive({
      date: dateStr,
      forceRefresh: true,
    });
    return NextResponse.json({
      success: true,
      syncedDate: result.date,
      count: result.count,
    });
  } catch (error: any) {
    console.error('GET /api/cron/news error:', error);
    return NextResponse.json(
      { success: false, error: error?.message || 'Cron news sync failed' },
      { status: 500 }
    );
  }
}
