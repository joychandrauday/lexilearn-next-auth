import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import { getRequestUserEmail } from '@/lib/request-user';
import { getCanonicalExam } from '@/lib/config/exams';
import { getWeeklyCohortForUser, resolveCohortTrack } from '@/lib/weekly-cohort';

export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json({
        success: true,
        guest: true,
        message: 'আপনার পরীক্ষার ট্র্যাকের সাপ্তাহিক অবস্থান দেখতে লগইন করুন।',
      });
    }
    const cohort = await getWeeklyCohortForUser(email);
    return NextResponse.json({
      success: true,
      guest: false,
      cohort,
    });
  } catch (err: any) {
    console.error('GET /api/me/cohort error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json(
        { success: false, error: 'কহর্টে অংশ নিতে লগইন করুন' },
        { status: 401 }
      );
    }

    await connectDb();
    const body = await req.json().catch(() => ({}));
    const optIn = Boolean(body.optIn);

    const profile: any = await UserProfile.findOne({ email })
      .select('targetExam cohortTrack')
      .lean();
    const requestedTrack = body.examTrack ? String(body.examTrack).trim() : '';
    const resolvedTrack = requestedTrack
      ? getCanonicalExam(requestedTrack)
      : resolveCohortTrack(profile?.cohortTrack, profile?.targetExam);

    await UserProfile.findOneAndUpdate(
      { email },
      {
        $set: {
          cohortOptIn: optIn,
          cohortTrack: resolvedTrack.id,
        },
      },
      { upsert: true }
    );

    const cohort = await getWeeklyCohortForUser(email);
    return NextResponse.json({
      success: true,
      cohort,
    });
  } catch (err: any) {
    console.error('POST /api/me/cohort error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}
