import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import ChallengeAttempt from '@/lib/models/ChallengeAttempt';
import StreakChallenge from '@/lib/models/StreakChallenge';
import UserProfile from '@/lib/models/UserProfile';
import { getRequestUserEmail } from '@/lib/request-user';
import { isValidDateStr, todayDhaka } from '@/lib/date-dhaka';

export const dynamic = 'force-dynamic';

function serializeChallenge(doc: any) {
  return {
    token: doc.token,
    date: doc.date,
    creatorName: doc.creatorName,
    creatorScore: doc.creatorScore,
    creatorTotal: doc.creatorTotal,
    creatorTimeSeconds: doc.creatorTimeSeconds,
    creatorStreak: doc.creatorStreak,
    acceptedBy: (doc.acceptedBy || []).map((a: any) => ({
      name: a.name,
      score: a.score,
      total: a.total,
      timeSeconds: a.timeSeconds,
      streak: a.streak,
      playedAt: a.playedAt ? new Date(a.playedAt).toISOString() : null,
    })),
  };
}

/**
 * GET /api/daily-10/challenge?token=...
 */
export async function GET(req: NextRequest) {
  try {
    const token = (new URL(req.url).searchParams.get('token') || '').trim();
    if (!token) {
      return NextResponse.json({ success: false, error: 'token required' }, { status: 400 });
    }
    await connectDb();
    const doc = await StreakChallenge.findOne({ token }).lean();
    if (!doc) {
      return NextResponse.json({ success: false, error: 'চ্যালেঞ্জটি পাওয়া যায়নি' }, { status: 404 });
    }
    return NextResponse.json({
      success: true,
      challenge: serializeChallenge(doc),
    });
  } catch (err: any) {
    console.error('GET /api/daily-10/challenge error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

/**
 * POST /api/daily-10/challenge
 * Create a shareable challenge token for a completed Daily-10 set.
 * Logged-in creators always use their real DB attempt score (never client-trusted).
 */
export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const date = String(body.date || todayDhaka());
    if (!isValidDateStr(date)) {
      return NextResponse.json({ success: false, error: 'Invalid date' }, { status: 400 });
    }

    const email = await getRequestUserEmail(req);
    const displayName = String(body.displayName || '').trim().slice(0, 40);

    if (email) {
      const existing = await StreakChallenge.findOne({ creatorEmail: email, date }).lean();
      if (existing) {
        return NextResponse.json({
          success: true,
          token: existing.token,
          shareUrl: `https://growwithowl.com/daily-10?challenge=${encodeURIComponent(existing.token)}`,
          challenge: serializeChallenge(existing),
        });
      }

      const [attempt, profile]: [any, any] = await Promise.all([
        ChallengeAttempt.findOne({ userEmail: email, date }).lean(),
        UserProfile.findOne({ email }).select('name daily10Streak streakCount').lean(),
      ]);

      if (!attempt) {
        return NextResponse.json(
          { success: false, error: 'চ্যালেঞ্জ তৈরি করতে আগে আজকের ১০টি প্রশ্ন শেষ করুন' },
          { status: 400 }
        );
      }

      const token = crypto.randomBytes(8).toString('hex');
      const creatorName =
        displayName || attempt.displayName || profile?.name || 'বন্ধু';
      const creatorStreak = Math.max(profile?.daily10Streak || 0, profile?.streakCount || 0);

      const created = await StreakChallenge.create({
        token,
        date,
        creatorEmail: email,
        creatorName,
        creatorScore: attempt.score,
        creatorTotal: attempt.total,
        creatorTimeSeconds: attempt.timeSeconds,
        creatorStreak,
      });

      return NextResponse.json({
        success: true,
        token: created.token,
        shareUrl: `https://growwithowl.com/daily-10?challenge=${encodeURIComponent(created.token)}`,
        challenge: serializeChallenge(created.toObject()),
      });
    }

    // Guest creator (uses their real completed run in the same session, streak = 0)
    const total = Math.max(1, Math.min(20, Number(body.total) || 10));
    const score = Math.max(0, Math.min(total, Number(body.score) || 0));
    const timeSeconds = Math.max(0, Math.min(86400, Number(body.timeSeconds) || 0));
    const guestKey = req.cookies.get('owl_sid')?.value || crypto.randomUUID();
    const token = crypto.randomBytes(8).toString('hex');

    const created = await StreakChallenge.create({
      token,
      date,
      creatorGuestKey: guestKey,
      creatorName: displayName || 'আপনার বন্ধু',
      creatorScore: score,
      creatorTotal: total,
      creatorTimeSeconds: timeSeconds,
      creatorStreak: 0,
    });

    return NextResponse.json({
      success: true,
      token: created.token,
      shareUrl: `https://growwithowl.com/daily-10?challenge=${encodeURIComponent(created.token)}`,
      challenge: serializeChallenge(created.toObject()),
    });
  } catch (err: any) {
    console.error('POST /api/daily-10/challenge error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

/**
 * PATCH /api/daily-10/challenge
 * Friend accepts & completes the challenge on the exact same Daily-10 date set.
 */
export async function PATCH(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const token = String(body.token || '').trim();
    if (!token) {
      return NextResponse.json({ success: false, error: 'token required' }, { status: 400 });
    }

    const challenge = await StreakChallenge.findOne({ token });
    if (!challenge) {
      return NextResponse.json({ success: false, error: 'চ্যালেঞ্জটি পাওয়া যায়নি' }, { status: 404 });
    }

    const email = await getRequestUserEmail(req);
    const guestKey = req.cookies.get('owl_sid')?.value || null;
    const friendNameInput = String(body.name || '').trim().slice(0, 40);

    let score = 0;
    let total = challenge.creatorTotal;
    let timeSeconds = 0;
    let streak = 0;
    let name = friendNameInput || 'আপনি';

    if (email) {
      const [attempt, profile]: [any, any] = await Promise.all([
        ChallengeAttempt.findOne({ userEmail: email, date: challenge.date }).lean(),
        UserProfile.findOne({ email }).select('name daily10Streak streakCount').lean(),
      ]);
      if (!attempt) {
        return NextResponse.json(
          { success: false, error: 'চ্যালেঞ্জ তুলনা করতে আগে সেটটি সম্পন্ন করুন' },
          { status: 400 }
        );
      }
      score = attempt.score;
      total = attempt.total;
      timeSeconds = attempt.timeSeconds;
      streak = Math.max(profile?.daily10Streak || 0, profile?.streakCount || 0);
      name = friendNameInput || attempt.displayName || profile?.name || 'আপনি';
    } else {
      total = Math.max(1, Math.min(20, Number(body.total) || challenge.creatorTotal));
      score = Math.max(0, Math.min(total, Number(body.score) || 0));
      timeSeconds = Math.max(0, Math.min(86400, Number(body.timeSeconds) || 0));
    }

    // Avoid duplicate entries for the same logged-in creator/friend
    if (!(email && challenge.creatorEmail === email)) {
      const existingIdx = challenge.acceptedBy.findIndex((a) =>
        email ? a.userEmail === email : guestKey ? a.guestKey === guestKey : false
      );
      const entry = {
        userEmail: email || null,
        guestKey: email ? null : guestKey,
        name,
        score,
        total,
        timeSeconds,
        streak,
        playedAt: new Date(),
      };
      if (existingIdx >= 0) {
        challenge.acceptedBy[existingIdx] = entry;
      } else {
        challenge.acceptedBy.push(entry);
      }
      await challenge.save();
    }

    return NextResponse.json({
      success: true,
      comparison: {
        creator: {
          name: challenge.creatorName,
          score: challenge.creatorScore,
          total: challenge.creatorTotal,
          timeSeconds: challenge.creatorTimeSeconds,
          streak: challenge.creatorStreak,
        },
        challenger: {
          name,
          score,
          total,
          timeSeconds,
          streak,
        },
      },
      challenge: serializeChallenge(challenge.toObject()),
    });
  } catch (err: any) {
    console.error('PATCH /api/daily-10/challenge error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}
