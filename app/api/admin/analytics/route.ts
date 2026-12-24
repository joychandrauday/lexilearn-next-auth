import { NextRequest } from 'next/server';
import { connectDb } from '@/lib/db';
import TrackEvent from '@/lib/models/TrackEvent';
import UserProfile from '@/lib/models/UserProfile';
import { apiOk, authorizeAdmin } from '@/lib/admin/api-guard';
import { addDays, todayDhaka } from '@/lib/date-dhaka';

export const runtime = 'nodejs';

/**
 * Compute honest cohort retention (D1 / D7) from UserProfile.createdAt +
 * TrackEvent.userEmail (in Asia/Dhaka calendar days).
 */
async function computeRetentionKpis(todayStr: string) {
  const since30Str = addDays(todayStr, -30);
  const since30Date = new Date(`${since30Str}T00:00:00+06:00`);
  const todayStart = new Date(`${todayStr}T00:00:00+06:00`);

  const [
    dauSessions,
    dauLoggedInEvents,
    dauProfiles,
    recentUsers,
    activeUserDays,
  ] = await Promise.all([
    TrackEvent.distinct('sessionId', {
      createdAt: { $gte: todayStart },
      sessionId: { $nin: ['', null] },
    }),
    TrackEvent.distinct('userEmail', {
      createdAt: { $gte: todayStart },
      userEmail: { $nin: ['', null] },
    }),
    UserProfile.distinct('email', {
      lastActiveAt: { $gte: todayStart },
    }),
    UserProfile.find({ createdAt: { $gte: since30Date } })
      .select('email createdAt')
      .lean(),
    TrackEvent.aggregate([
      {
        $match: {
          createdAt: { $gte: since30Date },
          userEmail: { $nin: ['', null] },
        },
      },
      {
        $group: {
          _id: {
            email: '$userEmail',
            day: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Dhaka' } },
          },
        },
      },
    ]),
  ]);

  const dauUsersSet = new Set<string>([
    ...(dauLoggedInEvents as string[]).map((e) => String(e).toLowerCase()),
    ...(dauProfiles as string[]).map((e) => String(e).toLowerCase()),
  ]);

  const activeByEmail = new Map<string, Set<string>>();
  for (const row of activeUserDays as any[]) {
    const email = String(row._id?.email || '').toLowerCase();
    const day = String(row._id?.day || '');
    if (!email || !day) continue;
    if (!activeByEmail.has(email)) activeByEmail.set(email, new Set());
    activeByEmail.get(email)!.add(day);
  }

  let d1Cohort = 0;
  let d1Returned = 0;
  let d7Cohort = 0;
  let d7Returned = 0;

  for (const u of recentUsers as any[]) {
    const email = String(u.email || '').toLowerCase();
    if (!email || !u.createdAt) continue;
    const regDay = todayDhaka(new Date(u.createdAt));
    const d1Day = addDays(regDay, 1);
    const d7Day = addDays(regDay, 7);
    const userDays = activeByEmail.get(email);

    if (d1Day <= todayStr) {
      d1Cohort += 1;
      if (userDays?.has(d1Day)) d1Returned += 1;
    }
    if (d7Day <= todayStr) {
      d7Cohort += 1;
      if (userDays?.has(d7Day)) d7Returned += 1;
    }
  }

  return {
    dauLoggedIn: dauUsersSet.size,
    dauSessions: (dauSessions as string[]).length,
    d1: {
      cohort: d1Cohort,
      returned: d1Returned,
      rate: d1Cohort > 0 ? Math.round((d1Returned / d1Cohort) * 100) : null,
    },
    d7: {
      cohort: d7Cohort,
      returned: d7Returned,
      rate: d7Cohort > 0 ? Math.round((d7Returned / d7Cohort) * 100) : null,
    },
  };
}

/** GET /api/admin/analytics - internal events + honest DAU / D1 / D7 KPIs over the last 30 days. */
export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  const todayStr = todayDhaka();
  const since = new Date(Date.now() - 29 * 24 * 60 * 60 * 1000);

  const [byDay, topEvents, topPaths, recent, total30, totalToday, distinctNames, kpis] = await Promise.all([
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
      createdAt: { $gte: new Date(`${todayStr}T00:00:00+06:00`) },
    }),
    TrackEvent.distinct('name'),
    computeRetentionKpis(todayStr),
  ]);

  return apiOk({
    gaMeasurementId: process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || 'G-TDQG9VCCMB',
    gaUrl: 'https://analytics.google.com/',
    totals: { last30Days: total30, today: totalToday, distinctEvents: (distinctNames as string[]).length },
    kpis,
    byDay: (byDay as any[]).map((r) => ({ date: r._id, count: r.n })),
    topEvents: (topEvents as any[]).map((r) => ({ name: r._id, count: r.n })),
    topPaths: (topPaths as any[]).map((r) => ({ path: r._id, count: r.n })),
    recent,
  });
}
