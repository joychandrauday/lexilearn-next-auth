import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { connectDb } from '@/lib/db';
import BankAdEnrollment from '@/lib/models/BankAdEnrollment';
import BankAdPlanBlock from '@/lib/models/BankAdPlanBlock';
import BankAdBlockProgress from '@/lib/models/BankAdBlockProgress';
import BankAdSyllabusTopic from '@/lib/models/BankAdSyllabusTopic';
import BankAdTopicProgress from '@/lib/models/BankAdTopicProgress';
import BankAdMockTest from '@/lib/models/BankAdMockTest';
import BankAdErrorLog from '@/lib/models/BankAdErrorLog';
import { computeBankAdSchedule, getDhakaDateStr } from '@/lib/bank-ad/schedule';
import {
  getCachedBankAdBlocks,
  getCachedBankAdSyllabusTopics,
} from '@/lib/bank-ad/cache';

export const dynamic = 'force-dynamic';

export async function GET() {
  await connectDb();
  const session = await auth();
  const email = session?.user?.email?.toLowerCase().trim();
  const todayDhaka = getDhakaDateStr();

  // 1. Enrollment (auto-create & backfill startDate from earliest progress if missing)
  let enrollment: any = email ? await BankAdEnrollment.findOne({ userEmail: email }).lean() : null;
  if (email && !enrollment) {
    const earliestProgress: any = await BankAdBlockProgress.findOne({ userEmail: email })
      .sort({ createdAt: 1 })
      .lean();
    const inferredStartDate = earliestProgress?.createdAt
      ? getDhakaDateStr(new Date(earliestProgress.createdAt))
      : todayDhaka;

    enrollment = await BankAdEnrollment.findOneAndUpdate(
      { userEmail: email },
      {
        $setOnInsert: {
          userEmail: email,
          startDate: inferredStartDate,
          targetPreliNetScore: 70,
          status: 'active',
          dayOffDates: [],
        },
      },
      { upsert: true, new: true }
    ).lean();
  }

  if (!enrollment) {
    enrollment = {
      userEmail: email || 'guest',
      startDate: todayDhaka,
      targetPreliNetScore: 70,
      status: 'active',
      dayOffDates: [],
    };
  }

  // Calculate day index and Day Off schedule in Asia/Dhaka
  const schedule = computeBankAdSchedule(
    enrollment.startDate,
    Array.isArray(enrollment.dayOffDates) ? enrollment.dayOffDates : [],
    todayDhaka
  );
  const currentDay = schedule.currentDay;

  // 2. Blocks & Progress
  const totalBlocks = 240;
  const blockProgressList = email
    ? await BankAdBlockProgress.find({ userEmail: email }).lean()
    : [];

  const completedBlocks = blockProgressList.filter((p: any) => p.status === 'Done').length;
  const inProgressBlocks = blockProgressList.filter((p: any) => p.status === 'In Progress').length;
  const totalActualMinutes = blockProgressList.reduce((acc: number, p: any) => acc + (p.actualMinutes || 0), 0);
  const hoursLogged = +(totalActualMinutes / 60).toFixed(1);
  const routineProgressPercent = Math.round((completedBlocks / totalBlocks) * 100);

  // 3. Today's blocks (from cached curriculum blocks)
  const allBlocks = await getCachedBankAdBlocks();
  const todayRawBlocks = allBlocks.filter((b: any) => b.dayNumber === currentDay);
  const blockProgMap = new Map(blockProgressList.map((p: any) => [p.blockId, p]));
  const todayBlocks = todayRawBlocks.map((b: any) => ({
    ...b,
    progress: blockProgMap.get(String(b._id)) || null,
  }));

  // 4. Syllabus stats (from cached syllabus topics)
  const allTopics = await getCachedBankAdSyllabusTopics();
  const topicProgList = email
    ? await BankAdTopicProgress.find({ userEmail: email }).lean()
    : [];
  const topicProgMap = new Map(topicProgList.map((tp: any) => [tp.topicId, tp]));

  const subjects = ['Math', 'Analytical', 'Bangla', 'English', 'Banking & GK', 'ICT'];
  const subjectSummary: Record<string, any> = {};

  for (const s of subjects) {
    subjectSummary[s] = {
      subject: s,
      total: 0,
      notStarted: 0,
      conceptDone: 0,
      mcqsDone: 0,
      mastered: 0,
      lastMinFlagged: 0,
      masteryPercent: 0,
    };
  }

  let totalMasteredTopics = 0;
  for (const topic of allTopics) {
    const s = topic.subject;
    if (!subjectSummary[s]) {
      subjectSummary[s] = {
        subject: s,
        total: 0,
        notStarted: 0,
        conceptDone: 0,
        mcqsDone: 0,
        mastered: 0,
        lastMinFlagged: 0,
        masteryPercent: 0,
      };
    }
    subjectSummary[s].total++;

    const prog = topicProgMap.get(topic.topicId);
    const status = prog?.status || 'Not Started';
    if (status === 'Revised / Mastered') {
      subjectSummary[s].mastered++;
      totalMasteredTopics++;
    } else if (status === '50+ MCQs Done') {
      subjectSummary[s].mcqsDone++;
    } else if (status === 'Concept Done') {
      subjectSummary[s].conceptDone++;
    } else {
      subjectSummary[s].notStarted++;
    }

    if (prog?.lastMinFlag || (!prog && topic.lastMinFlag)) {
      subjectSummary[s].lastMinFlagged++;
    }
  }

  for (const s of Object.keys(subjectSummary)) {
    const item = subjectSummary[s];
    item.masteryPercent = item.total > 0 ? Math.round((item.mastered / item.total) * 100) : 0;
  }

  // 5. Mocks
  const mocks = email ? await BankAdMockTest.find({ userEmail: email }).sort({ mockNumber: 1 }).lean() : [];
  const validMocks = mocks.filter((m: any) => m.attempted > 0);
  const avgMockNetScore = validMocks.length > 0
    ? +(validMocks.reduce((sum: number, m: any) => sum + (m.netScore || 0), 0) / validMocks.length).toFixed(2)
    : 0;

  // 6. Errors
  const errors = email ? await BankAdErrorLog.find({ userEmail: email }).lean() : [];
  const pendingErrors = errors.filter((e: any) => e.resolvedStatus === 'Pending').length;
  const resolvedErrors = errors.filter((e: any) => e.resolvedStatus !== 'Pending').length;

  return NextResponse.json({
    enrollment,
    currentDay,
    isTodayDayOff: schedule.isTodayDayOff,
    todayDate: schedule.todayDate,
    endDate: schedule.endDate,
    dayOffDates: schedule.dayOffDates,
    totalDayOffs: schedule.totalDayOffs,
    stats: {
      totalBlocks,
      completedBlocks,
      inProgressBlocks,
      routineProgressPercent,
      hoursLogged,
      totalTopics: allTopics.length,
      masteredTopics: totalMasteredTopics,
      syllabusMasteryPercent: allTopics.length > 0 ? Math.round((totalMasteredTopics / allTopics.length) * 100) : 0,
      mocksCount: validMocks.length,
      avgMockNetScore,
      totalErrors: errors.length,
      pendingErrors,
      resolvedErrors,
    },
    subjectSummary: Object.values(subjectSummary),
    todayBlocks,
    isGuest: !email,
  });
}
