import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { connectDb } from '@/lib/db';
import BankAdEnrollment from '@/lib/models/BankAdEnrollment';
import { getDhakaDateStr, isValidDateStr } from '@/lib/bank-ad/schedule';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase().trim();
  const body = await req.json().catch(() => ({}));
  const startDate = isValidDateStr(body?.startDate) ? body.startDate : getDhakaDateStr();
  const target = Number(body?.targetPreliNetScore || 70);

  if (!email) {
    // Guest response
    return NextResponse.json({
      enrollment: {
        userEmail: 'guest',
        startDate,
        targetPreliNetScore: target,
        status: 'active',
        dayOffDates: [],
      },
      isGuest: true,
    });
  }

  await connectDb();
  const existing = await BankAdEnrollment.findOne({ userEmail: email }).lean();
  const preservedDayOffs = Array.isArray(existing?.dayOffDates)
    ? existing.dayOffDates.filter((d: string) => isValidDateStr(d) && d >= startDate)
    : [];

  const doc = await BankAdEnrollment.findOneAndUpdate(
    { userEmail: email },
    {
      $set: {
        startDate,
        targetPreliNetScore: target,
        status: 'active',
        dayOffDates: preservedDayOffs,
      },
    },
    { upsert: true, new: true }
  );
  return NextResponse.json({ enrollment: doc, isGuest: false });
}

export async function GET() {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase().trim();
  const todayDhaka = getDhakaDateStr();
  if (!email) {
    return NextResponse.json({
      enrollment: {
        userEmail: 'guest',
        startDate: todayDhaka,
        targetPreliNetScore: 70,
        status: 'active',
        dayOffDates: [],
      },
      isGuest: true,
    });
  }
  await connectDb();
  let doc = await BankAdEnrollment.findOne({ userEmail: email });
  if (!doc) {
    doc = await BankAdEnrollment.create({
      userEmail: email,
      startDate: todayDhaka,
      targetPreliNetScore: 70,
      status: 'active',
      dayOffDates: [],
    });
  }
  return NextResponse.json({ enrollment: doc, isGuest: false });
}
