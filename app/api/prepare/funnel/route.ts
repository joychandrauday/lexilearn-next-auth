import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import UserProfile from '../../../../lib/models/UserProfile';
import { getRequestUserEmail } from '../../../../lib/request-user';

export const dynamic = 'force-dynamic';

/**
 * POST /api/prepare/funnel { source?, medium?, campaign? }
 * Records first-touch acquisition on the user's profile (set once, never
 * overwritten). Identity from session server-side.
 */
export async function POST(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json({ success: false, error: 'লগইন দরকার' }, { status: 401 });
    }
    const body = await req.json().catch(() => ({}));
    const source = String(body.source || '').slice(0, 80).trim();
    const medium = String(body.medium || '').slice(0, 80).trim();
    const campaign = String(body.campaign || '').slice(0, 120).trim();
    if (!source && !medium && !campaign) {
      return NextResponse.json({ success: false, error: 'source/medium/campaign দরকার' }, { status: 400 });
    }
    await connectDb();
    const existing: any = await UserProfile.findOne({ email }, { firstTouchSource: 1 }).lean();
    if (existing?.firstTouchSource) {
      return NextResponse.json({ success: true, alreadySet: true });
    }
    await UserProfile.updateOne(
      { email },
      {
        $setOnInsert: { email },
        $set: {
          firstTouchSource: source,
          firstTouchMedium: medium,
          firstTouchCampaign: campaign,
          firstTouchAt: new Date(),
        },
      },
      { upsert: true }
    );
    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('POST /api/prepare/funnel error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}
