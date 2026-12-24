import { connectDb } from './db';
import UserProfile from './models/UserProfile';
import UserProgress from './models/UserProgress';
import Notification from './models/Notification';
import { addDays, dhakaWeekKey, todayDhaka, yesterdayDhaka } from './date-dhaka';

export interface RecordActivityOptions {
  userEmail: string;
  xpEarned: number;
  focusMinutes?: number;
  dateStr?: string; // YYYY-MM-DD (Asia/Dhaka)
}

export interface ActivitySyncResult {
  streak: number;
  longestStreak: number;
  totalXp: number;
  level: number;
  totalFocusMinutes: number;
  xpEarned: number;
  freezeUsed?: boolean;
  milestoneUnlocked?: number | null;
}

const STREAK_MILESTONES: Array<{ days: number; badge: string }> = [
  { days: 3, badge: '৩ দিনের ধারা' },
  { days: 7, badge: '৭ দিনের ধারা' },
  { days: 14, badge: '১৪ দিনের ধারা' },
];

/**
 * Centrally calculates consecutive-day streak (Asia/Dhaka) with 1/week
 * automatic streak freeze and 3/7/14 milestones, keeping UserProgress and
 * UserProfile synchronized.
 */
export async function recordUserActivityStreakAndXp({
  userEmail,
  xpEarned,
  focusMinutes = 0,
  dateStr,
}: RecordActivityOptions): Promise<ActivitySyncResult> {
  await connectDb();

  const cleanEmail = userEmail.toLowerCase().trim();
  const today = dateStr || todayDhaka();
  const yesterday = dateStr ? addDays(today, -1) : yesterdayDhaka();
  const twoDaysAgo = addDays(today, -2);
  const currentWeek = dhakaWeekKey(new Date(`${today}T12:00:00+06:00`));

  let [progress, profile] = await Promise.all([
    UserProgress.findOne({ userEmail: cleanEmail }),
    UserProfile.findOne({ email: cleanEmail }),
  ]);

  let freezeUsed = false;

  if (!progress) {
    progress = new UserProgress({
      userEmail: cleanEmail,
      streak: 1,
      longestStreak: 1,
      lastActiveDate: today,
      todayDate: today,
      todayReviewsCount: 0,
      xp: xpEarned,
      level: Math.floor(xpEarned / 100) + 1,
    });
  } else {
    if (progress.lastActiveDate === yesterday) {
      progress.streak = (progress.streak || 0) + 1;
    } else if (progress.lastActiveDate === today) {
      if (!progress.streak || progress.streak < 1) {
        progress.streak = 1;
      }
    } else if (
      progress.lastActiveDate === twoDaysAgo &&
      (progress.streak || 0) >= 1 &&
      profile &&
      profile.streakFreezeWeek !== currentWeek
    ) {
      // Missed exactly 1 day -> consume 1/week streak freeze
      freezeUsed = true;
      progress.streak = (progress.streak || 0) + 1;
      profile.streakFreezeWeek = currentWeek;
      profile.streakFreezeUsedAt = new Date();
    } else {
      progress.streak = 1;
    }

    if (progress.streak > (progress.longestStreak || 0)) {
      progress.longestStreak = progress.streak;
    }

    progress.lastActiveDate = today;
    progress.todayDate = today;
    progress.xp = (progress.xp || 0) + xpEarned;
    progress.level = Math.floor(progress.xp / 100) + 1;
  }

  await progress.save();

  let milestoneUnlocked: number | null = null;
  const newBadges: string[] = [];
  if (profile) {
    const existingBadges = new Set(profile.badges || []);
    for (const m of STREAK_MILESTONES) {
      if (progress.streak >= m.days && !existingBadges.has(m.badge)) {
        newBadges.push(m.badge);
        milestoneUnlocked = m.days;
      }
    }

    profile.streakCount = progress.streak;
    profile.contributionPoints = (profile.contributionPoints || 0) + xpEarned;
    if (focusMinutes > 0) {
      profile.totalFocusMinutes = (profile.totalFocusMinutes || 0) + focusMinutes;
    }
    profile.lastActiveAt = new Date();
    if (!existingBadges.has('ডিপ ফোকাস লার্নার')) newBadges.push('ডিপ ফোকাস লার্নার');
    if (newBadges.length > 0) {
      profile.badges = [...(profile.badges || []), ...newBadges];
    }
    await profile.save();
  } else {
    profile = await UserProfile.create({
      email: cleanEmail,
      name: cleanEmail.split('@')[0],
      streakCount: progress.streak,
      contributionPoints: progress.xp,
      totalFocusMinutes: focusMinutes,
      lastActiveAt: new Date(),
      badges: ['ডিপ ফোকাস লার্নার'],
    });
  }

  if (freezeUsed) {
    void Notification.create({
      recipientEmail: cleanEmail,
      type: 'streak_freeze',
      title: 'সাপ্তাহিক স্ট্রিক ফ্রীজ ব্যবহৃত হয়েছে',
      body: `গতকাল বিরতি থাকলেও আপনার ${progress.streak} দিনের ধারা সুরক্ষিত রাখা হয়েছে।`,
      link: '/profile',
    }).catch(() => {});
  }

  if (milestoneUnlocked) {
    void Notification.create({
      recipientEmail: cleanEmail,
      type: 'streak_milestone',
      title: `অভিনন্দন! ${milestoneUnlocked} দিনের স্ট্রিক মাইলফলক`,
      body: `আপনি টানা ${milestoneUnlocked} দিন অনুশীলন করে নতুন ব্যাজ অর্জন করেছেন।`,
      link: '/profile',
    }).catch(() => {});
  }

  return {
    streak: progress.streak,
    longestStreak: progress.longestStreak,
    totalXp: profile.contributionPoints || progress.xp,
    level: progress.level,
    totalFocusMinutes: profile.totalFocusMinutes || 0,
    xpEarned,
    freezeUsed,
    milestoneUnlocked,
  };
}

/**
 * Retrieve user's current streak and XP from synchronized stores
 */
export async function getUserStreakAndXp(userEmail: string) {
  await connectDb();
  const cleanEmail = userEmail.toLowerCase().trim();

  const [progress, profile] = await Promise.all([
    UserProgress.findOne({ userEmail: cleanEmail }).lean(),
    UserProfile.findOne({ email: cleanEmail }).lean(),
  ]);

  const streak = Math.max(progress?.streak || 0, profile?.streakCount || 0);
  const xp = Math.max((progress as any)?.xp || 0, profile?.contributionPoints || 0);
  const level = progress?.level || Math.floor(xp / 100) + 1;
  const totalFocusMinutes = profile?.totalFocusMinutes || 0;

  return {
    streak,
    longestStreak: progress?.longestStreak || streak,
    xp,
    level,
    totalFocusMinutes,
  };
}
