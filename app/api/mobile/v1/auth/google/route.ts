import { NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import SubscriberLead from '@/lib/models/SubscriberLead';
import { signMobileToken } from '@/lib/jwt';
import { notifyAuthEvent } from '@/lib/telegram';

export async function POST(req: Request) {
  try {
    const { idToken } = await req.json();
    if (!idToken) {
      return NextResponse.json({ error: 'Missing idToken' }, { status: 400 });
    }

    // Verify Google ID token via Google OAuth2 tokeninfo endpoint
    const verifyRes = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`);
    if (!verifyRes.ok) {
      const errText = await verifyRes.text();
      console.error('Google token verification failed:', errText);
      return NextResponse.json({ error: 'Invalid Google token' }, { status: 401 });
    }

    const payload = await verifyRes.json();
    const { email, name, picture, sub } = payload;

    if (!email) {
      return NextResponse.json({ error: 'No email found in token' }, { status: 400 });
    }

    await connectDb();
    const cleanEmail = email.toLowerCase().trim();
    const fullName = name || cleanEmail.split('@')[0];
    const avatar = picture || '';

    const existingProfile: any = await UserProfile.findOne({ email: cleanEmail })
      .select('lastActiveAt targetExam')
      .lean();

    // Upsert UserProfile
    const userProfile = await UserProfile.findOneAndUpdate(
      { email: cleanEmail },
      {
        $set: {
          name: fullName,
          image: avatar,
          lastActiveAt: new Date(),
        },
        $setOnInsert: {
          targetExam: 'বিসিএস প্রিলিমিনারি (BCS)',
          preparationStage: 'প্রিলিমিনারি',
          dailyGoal: 20,
          bio: 'লক্ষ্য: বিসিএস ও প্রথম শ্রেণির সরকারি চাকরি',
        },
      },
      { upsert: true, new: true }
    );

    notifyAuthEvent({
      isNew: !existingProfile,
      email: cleanEmail,
      name: fullName,
      source: 'মোবাইল Google সাইন-আপ',
      provider: 'mobile-google',
      targetExam: existingProfile?.targetExam || userProfile.targetExam,
      previousActiveAt: existingProfile?.lastActiveAt,
    });

    // Track lead
    await SubscriberLead.findOneAndUpdate(
      { email: cleanEmail },
      {
        $set: {
          source: 'Mobile Google Login',
        },
      },
      { upsert: true }
    );

    const accessToken = await signMobileToken({
      id: userProfile._id.toString(),
      email: cleanEmail,
      name: fullName,
      role: userProfile.role || 'STUDENT',
    });

    return NextResponse.json({
      accessToken,
      refreshToken: '',
      user: {
        email: cleanEmail,
        name: fullName,
        image: avatar,
        targetExam: userProfile.targetExam,
        preparationStage: userProfile.preparationStage,
        dailyGoal: userProfile.dailyGoal,
      },
    });
  } catch (e: any) {
    console.error('Mobile auth error:', e);
    return NextResponse.json({ error: e?.message || 'Authentication failed' }, { status: 500 });
  }
}
