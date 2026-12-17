import { NextRequest, NextResponse } from 'next/server';
import { addDays, todayDhaka } from '../../../lib/date-dhaka';
import { connectDb } from '../../../lib/db';
import StudyRoutine, { IStudyRoutine } from '../../../lib/models/StudyRoutine';
import UserProfile from '../../../lib/models/UserProfile';

const DEFAULT_RECOMMENDED_TASKS = [
  {
    id: 'rec-1',
    title: 'Daily Exam Capsule & 5 Editorial Words Revision',
    slot: 'morning' as const,
    subject: 'English & Affairs',
    estimatedMinutes: 20,
    isCompleted: false,
    isDefaultRecommended: true,
  },
  {
    id: 'rec-2',
    title: 'Solve 50 Questions from 30-Year Smart Question Bank',
    slot: 'morning' as const,
    subject: 'Smart Question Bank',
    estimatedMinutes: 35,
    isCompleted: false,
    isDefaultRecommended: true,
  },
  {
    id: 'rec-3',
    title: 'English Grammar: Appropriate Prepositions & Subject-Verb Agreement',
    slot: 'afternoon' as const,
    subject: 'English Grammar',
    estimatedMinutes: 40,
    isCompleted: false,
    isDefaultRecommended: true,
  },
  {
    id: 'rec-4',
    title: 'Bangladesh Affairs: Key Constitution Articles & 1971 Timeline',
    slot: 'evening' as const,
    subject: 'Bangladesh Affairs',
    estimatedMinutes: 45,
    isCompleted: false,
    isDefaultRecommended: true,
  },
  {
    id: 'rec-5',
    title: 'Mistake Vault Revision & Daily Self-Reflection',
    slot: 'night' as const,
    subject: 'Mistake Vault',
    estimatedMinutes: 20,
    isCompleted: false,
    isDefaultRecommended: true,
  },
];

// Exam countdowns must come from verified official dates with a source link and
// a last-verified date. Until such a source is wired in, nothing is shown
// (previously hard-coded dates produced unsourced "0 days left" cards).
const TARGET_EXAMS: {
  name: string;
  targetDate: string;
  cadreCategory: string;
  color: string;
  sourceUrl?: string;
  lastVerified?: string;
}[] = [];

export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const { searchParams } = new URL(req.url);

    const todayStr = todayDhaka();
    const date = searchParams.get('date') || todayStr;
    const userEmail = searchParams.get('userEmail')?.toLowerCase().trim();
    if (!userEmail) {
      return NextResponse.json({ success: false, error: 'userEmail আবশ্যক' }, { status: 400 });
    }

    const routine = await StudyRoutine.findOne({ userEmail, date });

    // Fetch user profile and past 7 days history in parallel
    const pastDays: string[] = [];
    for (let i = 6; i >= 0; i--) {
      pastDays.push(addDays(todayStr, -i));
    }

    const [profile, pastRoutines] = await Promise.all([
      UserProfile.findOne({ email: userEmail }).lean(),
      StudyRoutine.find({
        userEmail,
        date: { $in: pastDays },
      }).lean(),
    ]);

    const historyMap = new Map<string, any>();
    pastRoutines.forEach((r) => historyMap.set(r.date, r));

    const weeklyHistory = pastDays.map((d) => {
      const item = historyMap.get(d);
      return {
        date: d,
        completedCount: item?.completedCount || 0,
        totalTasks: item?.totalTasks || 0,
        isAllCompleted: item?.isAllCompleted || false,
        focusMinutes: item?.focusMinutes || 0,
      };
    });

    // Calculate days left for target exams
    const now = new Date();
    const countdowns = TARGET_EXAMS.map((exam) => {
      const target = new Date(exam.targetDate);
      const diffMs = target.getTime() - now.getTime();
      const daysLeft = Math.max(0, Math.ceil(diffMs / (1000 * 60 * 60 * 24)));
      return {
        ...exam,
        daysLeft,
      };
    });

    return NextResponse.json({
      success: true,
      routine,
      weeklyHistory,
      countdowns,
      totalFocusMinutes: profile?.totalFocusMinutes || 0,
      todayDate: todayStr,
    });
  } catch (error: any) {
    console.error('GET /api/study-planner error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json();
    const { action, userEmail, date, taskId, taskData, focusMinutes, reflection } = body;

    const cleanEmail = (userEmail || '').toLowerCase().trim();
    if (!cleanEmail) {
      return NextResponse.json({ error: 'User login required' }, { status: 401 });
    }

    const todayStr = date || todayDhaka();
    let routine = await StudyRoutine.findOne({ userEmail: cleanEmail, date: todayStr });

    // Never silently seed a plan on first visit. A routine is created empty on
    // first real action, or filled with the starter plan only when the user
    // explicitly asks for it.
    if (!routine) {
      const starter = action === 'create-starter-plan';
      routine = await StudyRoutine.create({
        userEmail: cleanEmail,
        date: todayStr,
        tasks: starter ? DEFAULT_RECOMMENDED_TASKS : [],
        completedCount: 0,
        totalTasks: starter ? DEFAULT_RECOMMENDED_TASKS.length : 0,
        isAllCompleted: false,
        focusMinutes: 0,
      });

      if (starter) {
        return NextResponse.json({
          success: true,
          routine,
          message: 'আজকের শুরুর প্ল্যান তৈরি হয়েছে। প্রয়োজনমতো টাস্ক যোগ বা বাদ দিন।',
        });
      }
    }

    // 1. TOGGLE TASK COMPLETION
    if (action === 'toggle-task') {
      let newlyCompletedAll = false;
      const tasks = routine.tasks.map((t: any) => {
        if (t.id === taskId) {
          const nextState = !t.isCompleted;
          return {
            id: t.id,
            title: t.title,
            slot: t.slot,
            subject: t.subject,
            estimatedMinutes: t.estimatedMinutes,
            isCompleted: nextState,
            isDefaultRecommended: t.isDefaultRecommended,
          };
        }
        return t;
      });

      const completedCount = tasks.filter((t) => t.isCompleted).length;
      const isAllCompleted = tasks.length > 0 && completedCount === tasks.length;

      if (!routine.isAllCompleted && isAllCompleted) {
        newlyCompletedAll = true;
      }

      routine.tasks = tasks as any;
      routine.completedCount = completedCount;
      routine.totalTasks = tasks.length;
      routine.isAllCompleted = isAllCompleted;
      routine.markModified('tasks');
      await routine.save();

      // If user finished all daily routine tasks, award +30 XP bonus!
      if (newlyCompletedAll) {
        await UserProfile.findOneAndUpdate(
          { email: cleanEmail },
          {
            $inc: { contributionPoints: 30 },
            $addToSet: { badges: 'রুটিন চ্যাম্পিয়ন' },
          },
          { upsert: true }
        );
      }

      return NextResponse.json({
        success: true,
        routine,
        newlyCompletedAll,
        message: newlyCompletedAll
          ? 'অভিনন্দন! আজকের সমস্ত রুটিন সম্পন্ন হয়েছে। আপনার একাউন্টে +৩০ XP যোগ হয়েছে!'
          : 'টাস্ক স্ট্যাটাস সফলভাবে আপডেট হয়েছে।',
      });
    }

    // 2. ADD CUSTOM TASK
    if (action === 'add-task') {
      const { title, slot, subject, estimatedMinutes } = taskData || {};
      if (!title || !title.trim()) {
        return NextResponse.json({ error: 'Title is required' }, { status: 400 });
      }

      const newTask = {
        id: `custom-${Date.now()}`,
        title: title.trim(),
        slot: slot || 'anytime',
        subject: subject || 'General',
        estimatedMinutes: estimatedMinutes || 30,
        isCompleted: false,
        isDefaultRecommended: false,
      };

      routine.tasks.push(newTask as any);
      routine.totalTasks = routine.tasks.length;
      routine.isAllCompleted = false;
      routine.markModified('tasks');
      await routine.save();

      return NextResponse.json({
        success: true,
        routine,
        message: 'নতুন পড়ার লক্ষ্য যুক্ত করা হয়েছে!',
      });
    }

    // 3. DELETE TASK
    if (action === 'delete-task') {
      routine.tasks = routine.tasks.filter((t) => t.id !== taskId);
      routine.totalTasks = routine.tasks.length;
      routine.completedCount = routine.tasks.filter((t) => t.isCompleted).length;
      routine.isAllCompleted =
        routine.tasks.length > 0 && routine.completedCount === routine.tasks.length;
      routine.markModified('tasks');
      await routine.save();

      return NextResponse.json({
        success: true,
        routine,
        message: 'টাস্কটি মুছে ফেলা হয়েছে।',
      });
    }

    // 4. LOG POMODORO FOCUS MINUTES
    if (action === 'log-pomodoro') {
      const minutesToAdd = parseInt(focusMinutes || '25', 10);
      routine.focusMinutes = (routine.focusMinutes || 0) + minutesToAdd;
      await routine.save();

      // Update UserProfile total focus minutes & award +10 XP
      await UserProfile.findOneAndUpdate(
        { email: cleanEmail },
        {
          $inc: { totalFocusMinutes: minutesToAdd, contributionPoints: 10 },
          $addToSet: { badges: 'ডিপ ফোকাস লার্নার' },
        },
        { upsert: true }
      );

      return NextResponse.json({
        success: true,
        focusMinutes: routine.focusMinutes,
        message: `দারুণ! ${minutesToAdd} মিনিটের ডিপ ফোকাস স্টাডি সফলভাবে রেকর্ড হয়েছে (+১০ XP)।`,
      });
    }

    // 5. SAVE DAILY REFLECTION
    if (action === 'save-reflection') {
      routine.dailyReflection = reflection || '';
      await routine.save();

      return NextResponse.json({
        success: true,
        message: 'দৈনিক আত্মবিশ্লেষণ ও নোট সংরক্ষিত হয়েছে!',
      });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    console.error('POST /api/study-planner error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
