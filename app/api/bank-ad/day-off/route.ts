import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { connectDb } from '@/lib/db';
import BankAdEnrollment from '@/lib/models/BankAdEnrollment';
import BankAdBlockProgress from '@/lib/models/BankAdBlockProgress';
import { computeBankAdSchedule, getDhakaDateStr, isValidDateStr } from '@/lib/bank-ad/schedule';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase().trim();
  if (!email) {
    return NextResponse.json({ error: 'দিন অফ নেওয়ার জন্য অনুগ্রহ করে লগইন করুন' }, { status: 401 });
  }

  await connectDb();
  const body = await req.json().catch(() => ({}));
  const action: 'toggle' | 'add' | 'remove' =
    body?.action === 'add' || body?.action === 'remove' ? body.action : 'toggle';
  const todayDhaka = getDhakaDateStr();
  const targetDate = isValidDateStr(body?.date) ? body.date : todayDhaka;

  let enrollment = await BankAdEnrollment.findOne({ userEmail: email });
  if (!enrollment) {
    const earliestProgress: any = await BankAdBlockProgress.findOne({ userEmail: email })
      .sort({ createdAt: 1 })
      .lean();
    const inferredStartDate = earliestProgress?.createdAt
      ? getDhakaDateStr(new Date(earliestProgress.createdAt))
      : todayDhaka;

    enrollment = await BankAdEnrollment.create({
      userEmail: email,
      startDate: inferredStartDate,
      targetPreliNetScore: 70,
      status: 'active',
      dayOffDates: [],
    });
  }

  const currentList = Array.isArray(enrollment.dayOffDates)
    ? enrollment.dayOffDates.filter(isValidDateStr)
    : [];
  const exists = currentList.includes(targetDate);

  let nextList: string[];
  if (action === 'add') {
    nextList = exists ? currentList : [...currentList, targetDate];
  } else if (action === 'remove') {
    nextList = currentList.filter((d) => d !== targetDate);
  } else {
    nextList = exists ? currentList.filter((d) => d !== targetDate) : [...currentList, targetDate];
  }

  enrollment.dayOffDates = Array.from(new Set(nextList)).sort();
  await enrollment.save();

  const schedule = computeBankAdSchedule(enrollment.startDate, enrollment.dayOffDates, todayDhaka);

  return NextResponse.json({
    enrollment,
    isTodayDayOff: schedule.isTodayDayOff,
    currentDay: schedule.currentDay,
    todayDate: schedule.todayDate,
    endDate: schedule.endDate,
    dayOffDates: schedule.dayOffDates,
    totalDayOffs: schedule.totalDayOffs,
  });
}
