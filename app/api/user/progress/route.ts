import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import { auth } from '../../../../lib/auth';
import UserProgress from '../../../../lib/models/UserProgress';
import UserProfile from '../../../../lib/models/UserProfile';
import { todayDhaka, yesterdayDhaka } from '../../../../lib/date-dhaka';
import Word from '../../../../lib/models/Word';

function getTodayString(): string {
  return todayDhaka();
}

function getYesterdayString(): string {
  return yesterdayDhaka();
}

export async function GET(req: NextRequest) {
  try {
    const session = await auth();
    const email = session?.user?.email?.toLowerCase().trim();

    if (!email) {
      return NextResponse.json({ error: 'লগইন আবশ্যক' }, { status: 401 });
    }

    await connectDb();
    const minimal = req.nextUrl.searchParams.get('minimal') === '1';
    const today = getTodayString();
    const yesterday = getYesterdayString();

    const [existingProgress, userProfile] = await Promise.all([
      UserProgress.findOne({ userEmail: email }),
      UserProfile.findOne({ email }).select('streakCount').lean(),
    ]);

    let progress = existingProgress;

    if (!progress) {
      const wordsCount = minimal ? 0 : await Word.countDocuments({ userEmail: email });
      progress = await UserProgress.create({
        userEmail: email,
        streak: (userProfile as any)?.streakCount || 0,
        longestStreak: (userProfile as any)?.streakCount || 0,
        lastActiveDate: today,
        todayDate: today,
        todayReviewsCount: 0,
        wordsLearnedCount: wordsCount,
        xp: 0,
      });
    } else {
      let dirty = false;

      // Check if day changed
      if (progress.todayDate !== today) {
        progress.todayDate = today;
        progress.todayReviewsCount = 0;
        dirty = true;
      }

      // Check streak continuity
      if (progress.lastActiveDate && progress.lastActiveDate !== today && progress.lastActiveDate !== yesterday) {
        if (progress.streak !== 1) {
          progress.streak = 1;
          dirty = true;
        }
      }

      // Harmonize with UserProfile if available
      if (userProfile && ((userProfile as any).streakCount || 0) > progress.streak) {
        progress.streak = (userProfile as any).streakCount!;
        dirty = true;
      }

      if (dirty) {
        await progress.save();
      }
    }

    if (minimal) {
      return NextResponse.json({
        progress: { streak: progress.streak },
      });
    }

    // Get count of due words for today
    const [dueCount, totalWords] = await Promise.all([
      Word.countDocuments({
        userEmail: email,
        nextReviewAt: { $lte: new Date() },
      }),
      Word.countDocuments({ userEmail: email }),
    ]);

    return NextResponse.json({
      progress,
      dueCount,
      totalWords,
    });
  } catch (error: any) {
    console.error('GET /api/user/progress error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await auth();
    const userEmail = session?.user?.email?.toLowerCase().trim();
    if (!userEmail) {
      return NextResponse.json({ error: 'লগইন আবশ্যক' }, { status: 401 });
    }

    const body = await req.json();
    const { xpEarned = 10, reviewCompleted = true } = body;
    // XP is server-bounded: the client cannot grant itself arbitrary points.
    const xpAward = Math.min(Math.max(Number(xpEarned) || 10, 0), 20);

    await connectDb();
    const today = getTodayString();
    const yesterday = getYesterdayString();

    let progress = await UserProgress.findOne({ userEmail });

    if (!progress) {
      progress = new UserProgress({
        userEmail,
        streak: 1,
        longestStreak: 1,
        lastActiveDate: today,
        todayDate: today,
        todayReviewsCount: reviewCompleted ? 1 : 0,
        xp: xpAward,
        level: 1,
      });
    } else {
      // Reset today reviews if new day
      if (progress.todayDate !== today) {
        progress.todayDate = today;
        progress.todayReviewsCount = 0;
      }

      // Update streak
      if (progress.lastActiveDate === yesterday) {
        // Continued streak from yesterday
        progress.streak += 1;
        progress.lastActiveDate = today;
      } else if (progress.lastActiveDate !== today) {
        // Broken streak
        progress.streak = 1;
        progress.lastActiveDate = today;
      }

      if (progress.streak > (progress.longestStreak || 0)) {
        progress.longestStreak = progress.streak;
      }

      if (reviewCompleted) {
        progress.todayReviewsCount += 1;
      }

      // Add XP & calculate level
      progress.xp = (progress.xp || 0) + xpAward;
      progress.level = Math.floor(progress.xp / 100) + 1;
    }

    await progress.save();

    // Sync to UserProfile
    await UserProfile.findOneAndUpdate(
      { email: userEmail },
      {
        $set: { streakCount: progress.streak, lastActiveAt: new Date() },
        $inc: { contributionPoints: xpAward },
      }
    ).catch(() => {});

    return NextResponse.json({ success: true, progress });
  } catch (error: any) {
    console.error('POST /api/user/progress error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
