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
    .select('followedCircularIds circularAlertsOptIn circularAlertChannels reminderPreferences')
    .lean();
  const ch = profile?.circularAlertChannels || {};
  return NextResponse.json({
    success: true,
    followedIds: Array.isArray(profile?.followedCircularIds) ? profile.followedCircularIds : [],
    alertOptIn: profile?.circularAlertsOptIn !== false,
    channels: {
      inApp: ch.inApp !== false,
      email: Boolean(ch.email),
      telegram: Boolean(ch.telegram),
      telegramLinked: Boolean(profile?.reminderPreferences?.telegramChatId),
    },
  });
}

/** POST /api/circulars/follow -> { circularId?, follow?, alertOptIn?, channels? } */
export async function POST(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) {
    return NextResponse.json({ success: false, error: 'লগইন প্রয়োজন' }, { status: 401 });
  }
  const body = await req.json().catch(() => ({}));
  const circularId = String(body.circularId || '').trim();
  const hasFollow = typeof body.follow === 'boolean';
  const hasAlert = typeof body.alertOptIn === 'boolean';
  const hasChannels = body.channels && typeof body.channels === 'object';

  if (!circularId && !hasAlert && !hasChannels) {
    return NextResponse.json(
      { success: false, error: 'circularId, alertOptIn, or channels required' },
      { status: 400 }
    );
  }

  await connectDb();
  const update: Record<string, unknown> = {};
  const setFields: Record<string, unknown> = {};
  if (circularId && hasFollow) {
    if (body.follow) update.$addToSet = { followedCircularIds: circularId };
    else update.$pull = { followedCircularIds: circularId };
  }
  if (hasAlert) {
    setFields.circularAlertsOptIn = Boolean(body.alertOptIn);
  }
  if (hasChannels) {
    if (typeof body.channels.inApp === 'boolean') {
      setFields['circularAlertChannels.inApp'] = body.channels.inApp;
    }
    if (typeof body.channels.email === 'boolean') {
      setFields['circularAlertChannels.email'] = body.channels.email;
    }
    if (typeof body.channels.telegram === 'boolean') {
      setFields['circularAlertChannels.telegram'] = body.channels.telegram;
    }
  }
  if (Object.keys(setFields).length > 0) {
    update.$set = setFields;
  }

  const updated: any = await UserProfile.findOneAndUpdate({ email }, update, { new: true })
    .select('followedCircularIds circularAlertsOptIn circularAlertChannels reminderPreferences')
    .lean();

  const ch = updated?.circularAlertChannels || {};
  return NextResponse.json({
    success: true,
    followedIds: Array.isArray(updated?.followedCircularIds) ? updated.followedCircularIds : [],
    alertOptIn: updated?.circularAlertsOptIn !== false,
    channels: {
      inApp: ch.inApp !== false,
      email: Boolean(ch.email),
      telegram: Boolean(ch.telegram),
      telegramLinked: Boolean(updated?.reminderPreferences?.telegramChatId),
    },
  });
}
