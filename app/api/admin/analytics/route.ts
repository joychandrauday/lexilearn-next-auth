import { NextRequest } from 'next/server';
import { connectDb } from '@/lib/db';
import TrackEvent from '@/lib/models/TrackEvent';
import { apiOk, authorizeAdmin } from '@/lib/admin/api-guard';

export const runtime = 'nodejs';

/** GET /api/admin/analytics - internal events (no PII) over the last 30 days. */
export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  const since = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000);

  const [byDay, topEvents, topPaths, recent, total30, totalToday, distinctNames] = await Promise.all([
    TrackEvent.aggregate([
      { $match: { createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Dhaka' } },
          n: { $sum: 1 },
        },
      },
      { $sort: { _id: 1 } },
    ]),
    TrackEvent.aggregate([
      { $match: { createdAt: { $gte: since } } },
      { $group: { _id: '$name', n: { $sum: 1 } } },
      { $sort: { n: -1 } },
      { $limit: 12 },
    ]),
    TrackEvent.aggregate([
      { $match: { createdAt: { $gte: since }, path: { $nin: ['', null] } } },
      { $group: { _id: '$path', n: { $sum: 1 } } },
      { $sort: { n: -1 } },
      { $limit: 12 },
    ]),
    TrackEvent.find({}).sort({ createdAt: -1 }).limit(30).select('name path createdAt sessionId').lean(),
    TrackEvent.countDocuments({ createdAt: { $gte: since } }),
    TrackEvent.countDocuments({
      createdAt: { $gte: new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00+06:00`) },
    }),
    TrackEvent.distinct('name'),
  ]);

  return apiOk({
    gaMeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || 'G-TDQG9VCCMB',
    gaUrl: 'https://analytics.google.com/',
    totals: { last30Days: total30, today: totalToday, distinctEvents: (distinctNames as string[]).length },
    byDay: (byDay as any[]).map((r) => ({ date: r._id, count: r.n })),
    topEvents: (topEvents as any[]).map((r) => ({ name: r._id, count: r.n })),
    topPaths: (topPaths as any[]).map((r) => ({ path: r._id, count: r.n })),
    recent,
  });
}
