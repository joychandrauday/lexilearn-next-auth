import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import TestAttempt from '../../../../lib/models/TestAttempt';
import { getRequestUserEmail } from '../../../../lib/request-user';
import { getDueRevisionCount, getWeakestTopics } from '../../../../lib/prepare/queries';
import { getPrepareTopic, topicDisplayLabel } from '../../../../lib/prepare/taxonomy';

export const dynamic = 'force-dynamic';

/**
 * GET /api/prepare/dashboard-summary
 * Weakest topics + due revision + recent mock trend + one suggested action.
 * Identity from session server-side.
 */
export async function GET(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) return NextResponse.json({ success: true, guest: true });
    await connectDb();
    const [weakestRaw, dueCount, recentMocks] = await Promise.all([
      getWeakestTopics(email, 5).catch(() => []),
      getDueRevisionCount(email).catch(() => 0),
      TestAttempt.find({ userEmail: email }, { setSlug: 1, netScore: 1, completedAt: 1, level: 1 })
        .sort({ completedAt: -1 })
        .limit(5)
        .lean()
        .catch(() => []),
    ]);

    const weakest = weakestRaw.map((w) => ({
      topicKey: w.topicKey,
      labelBn: topicDisplayLabel(getPrepareTopic(w.topicKey), w.topicKey),
      accuracy: w.accuracy,
      attempts: w.attempts,
    }));

    const suggestedNext =
      dueCount > 0
        ? { labelBn: 'আজকের রিভিশন শেষ করো', href: '/mistakes', reasonBn: `ভুলের খাতায় ${dueCount}টা রিভিশন বাকি` }
        : weakest.length > 0
          ? { labelBn: 'দুর্বল টপিকের নোট পড়ো', href: '/prepare', reasonBn: `সবচেয়ে দুর্বল: ${weakest[0].labelBn}` }
          : { labelBn: 'একটা ফুল মক টেস্ট দাও', href: '/prepare', reasonBn: 'মক দিয়ে বর্তমান অবস্থা মাপো' };

    return NextResponse.json({
      success: true,
      guest: false,
      weakest,
      dueCount,
      recentMocks: (recentMocks as any[]).map((m) => ({
        setSlug: m.setSlug,
        level: m.level || '',
        netScore: m.netScore,
        completedAt: m.completedAt ? new Date(m.completedAt).toISOString() : '',
      })),
      suggestedNext,
    });
  } catch (err: any) {
    console.error('GET /api/prepare/dashboard-summary error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}
