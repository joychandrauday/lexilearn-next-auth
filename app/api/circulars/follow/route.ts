import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import { getRequestUserEmail } from '@/lib/request-user';

export const dynamic = 'force-dynamic';

/** GET /api/circulars/follow -> returns followed circular IDs for logged-in user. */
export async function GET(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) {
    return NextResponse.json({ success: true, followedIds: [] });
  }
  await connectDb();
  const profile: any = await UserProfile.findOne({ email }).select('followedCircularIds').lean();
  return NextResponse.json({
    success: true,
    followedIds: Array.isArray(profile?.followedCircularIds) ? profile.followedCircularIds : [],
  });
}

/** POST /api/circulars/follow -> { circularId, follow: boolean } */
export async function POST(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) {
    return NextResponse.json({ success: false, error: 'লগইন প্রয়োজন' }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const circularId = String(body.circularId || '').trim();
  const follow = Boolean(body.follow);

  if (!circularId) {
    return NextResponse.json({ success: false, error: 'circularId required' }, { status: 400 });
  }

  await connectDb();
  const op = follow
    ? { $addToSet: { followedCircularIds: circularId } }
    : { $pull: { followedCircularIds: circularId } };

  const updated: any = await UserProfile.findOneAndUpdate({ email }, op, { new: true })
    .select('followedCircularIds')
    .lean();

  return NextResponse.json({
    success: true,
    followedIds: Array.isArray(updated?.followedCircularIds) ? updated.followedCircularIds : [],
  });
}
