import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import { getRequestUserEmail } from '@/lib/request-user';

export const dynamic = 'force-dynamic';

/** GET /api/circulars/follow -> returns followed circular IDs and 7/3/1d alert opt-in. */
export async function GET(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) {
    return NextResponse.json({ success: true, followedIds: [], alertOptIn: false });
  }
  await connectDb();
  const profile: any = await UserProfile.findOne({ email })
    .select('followedCircularIds circularAlertsOptIn')
    .lean();
  return NextResponse.json({
    success: true,
    followedIds: Array.isArray(profile?.followedCircularIds) ? profile.followedCircularIds : [],
    alertOptIn: profile?.circularAlertsOptIn !== false,
  });
}

/** POST /api/circulars/follow -> { circularId?, follow?, alertOptIn? } */
export async function POST(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) {
    return NextResponse.json({ success: false, error: 'লগইন প্রয়োজন' }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const circularId = String(body.circularId || '').trim();
  const hasFollow = typeof body.follow === 'boolean';
  const hasAlert = typeof body.alertOptIn === 'boolean';

  if (!circularId && !hasAlert) {
    return NextResponse.json({ success: false, error: 'circularId or alertOptIn required' }, { status: 400 });
  }

  await connectDb();
  const update: Record<string, unknown> = {};
  if (circularId && hasFollow) {
    if (body.follow) update.$addToSet = { followedCircularIds: circularId };
    else update.$pull = { followedCircularIds: circularId };
  }
  if (hasAlert) {
    update.$set = { circularAlertsOptIn: Boolean(body.alertOptIn) };
  }

  const updated: any = await UserProfile.findOneAndUpdate({ email }, update, { new: true })
    .select('followedCircularIds circularAlertsOptIn')
    .lean();

  return NextResponse.json({
    success: true,
    followedIds: Array.isArray(updated?.followedCircularIds) ? updated.followedCircularIds : [],
    alertOptIn: updated?.circularAlertsOptIn !== false,
  });
}
