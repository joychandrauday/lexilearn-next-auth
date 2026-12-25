import { connectDb } from './db';
import Attempt from './models/Attempt';
import UserProfile from './models/UserProfile';
import { getCanonicalExam, resolveExamByAnyLabel } from './config/exams';
import { dhakaSaturdayWeekRange } from './date-dhaka';

export const COHORT_MIN_PARTICIPANTS = 10;

export interface WeeklyCohortSummary {
  weekStart: string;
  weekEnd: string;
  trackId: string;
  trackLabelBn: string;
  optedIn: boolean;
  participantsCount: number;
  minRequired: number;
  eligible: boolean;
  myScore: number;
  myAttempts: number;
  privateRank: number | null;
  percentile: number | null;
  messageBn: string;
}

export function resolveCohortTrack(cohortTrack?: string | null, targetExam?: string | null) {
  if (cohortTrack) {
    const found = getCanonicalExam(cohortTrack);
    if (found.id === cohortTrack) return found;
  }
  return resolveExamByAnyLabel(targetExam);
}

/**
 * Compute private rank + percentile within an exam-track cohort (opt-in only,
 * resets Saturday Asia/Dhaka). Never returns a global board or other users' names.
 */
export async function getWeeklyCohortForUser(
  userEmail: string,
  now: Date = new Date()
): Promise<WeeklyCohortSummary> {
  await connectDb();
  const cleanEmail = userEmail.toLowerCase().trim();
  const profile: any = await UserProfile.findOne({ email: cleanEmail })
    .select('targetExam cohortOptIn cohortTrack')
    .lean();

  const track = resolveCohortTrack(profile?.cohortTrack, profile?.targetExam);
  const optedIn = Boolean(profile?.cohortOptIn);
  const { weekStart, weekEnd, weekStartAt } = dhakaSaturdayWeekRange(now);

  // Cohort members opted into this exact exam track
  const cohortMembers = (await UserProfile.find({
    cohortOptIn: true,
    cohortTrack: track.id,
  })
    .select('email')
    .lean()) as Array<{ email: string }>;

  const memberEmails = [...new Set(cohortMembers.map((m) => String(m.email).toLowerCase().trim()))];

  const [myAgg, cohortAgg] = await Promise.all([
    Attempt.aggregate([
      { $match: { userEmail: cleanEmail, answeredAt: { $gte: weekStartAt } } },
      {
        $group: {
          _id: '$userEmail',
          score: { $sum: { $cond: ['$isCorrect', 1, 0] } },
          attempts: { $sum: 1 },
        },
      },
    ]),
    memberEmails.length > 0
      ? Attempt.aggregate([
          {
            $match: {
              userEmail: { $in: memberEmails },
              answeredAt: { $gte: weekStartAt },
            },
          },
          {
            $group: {
              _id: '$userEmail',
              score: { $sum: { $cond: ['$isCorrect', 1, 0] } },
              attempts: { $sum: 1 },
            },
          },
          { $match: { attempts: { $gte: 1 } } },
          { $sort: { score: -1, attempts: -1, _id: 1 } },
        ])
      : Promise.resolve([]),
  ]);

  const myScore = (myAgg[0] as any)?.score || 0;
  const myAttempts = (myAgg[0] as any)?.attempts || 0;
  const participantsCount = cohortAgg.length;
  const eligible = optedIn && participantsCount >= COHORT_MIN_PARTICIPANTS;

  let privateRank: number | null = null;
  let percentile: number | null = null;

  if (eligible) {
    const idx = (cohortAgg as any[]).findIndex(
      (r) => String(r._id).toLowerCase().trim() === cleanEmail
    );
    if (idx >= 0) {
      privateRank = idx + 1;
      percentile = Math.max(
        1,
        Math.round(((participantsCount - privateRank + 1) / participantsCount) * 100)
      );
    }
  }

  let messageBn = '';
  if (!optedIn) {
    messageBn = 'আপনার পরীক্ষা ট্র্যাকের সাপ্তাহিক কহর্টে যোগ দিন (অন্যদের কাছে নাম প্রকাশ হয় না)।';
  } else if (participantsCount < COHORT_MIN_PARTICIPANTS) {
    messageBn = 'আরও অংশগ্রহণকারী দরকার';
  } else if (privateRank === null) {
    messageBn = 'এই সপ্তাহে অন্তত ১টি প্রশ্ন সমাধান করলে আপনার ব্যক্তিগত র‍্যাংক দেখা যাবে।';
  } else {
    messageBn = 'এই সপ্তাহে আপনার ট্র্যাকের ব্যক্তিগত অবস্থান দেখানো হচ্ছে।';
  }

  return {
    weekStart,
    weekEnd,
    trackId: track.id,
    trackLabelBn: track.labelBn,
    optedIn,
    participantsCount,
    minRequired: COHORT_MIN_PARTICIPANTS,
    eligible: Boolean(eligible && privateRank !== null),
    myScore,
    myAttempts,
    privateRank,
    percentile,
    messageBn,
  };
}
