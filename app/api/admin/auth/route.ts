import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import AdminSetting from '../../../../lib/models/AdminSetting';
import { notifyAuthEvent } from '../../../../lib/telegram';

// Admin credentials come ONLY from env vars (see .env.example and
// docs/admin-setup.md). There is no hardcoded default email or password:
// if ADMIN_EMAIL / ADMIN_PASSWORD are not set on Vercel, admin login is
// refused. Previously this file defaulted to a public, well-known password
// ('joyuday2026' / 'admin1234') — anyone reading the public repo could log
// in as admin. That fallback has been removed.
const AUTHORIZED_ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ENV_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

export async function POST(req: NextRequest) {
  try {
    if (!AUTHORIZED_ADMIN_EMAIL || !ENV_ADMIN_PASSWORD) {
      return NextResponse.json(
        { error: 'অ্যাডমিন লগইন সেটআপ হয়নি — Vercel-এ ADMIN_EMAIL ও ADMIN_PASSWORD বসান (docs/admin-setup.md দেখুন)।' },
        { status: 503 }
      );
    }

    await connectDb();
    const body = await req.json();
    const { email, password } = body;

    if (!email || !password) {
      return NextResponse.json(
        { error: 'ইমেইল এবং পাসওয়ার্ড আবশ্যক' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();

    if (cleanEmail !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
      return NextResponse.json(
        { error: 'অননুমোদিত ইমেইল! শুধুমাত্র অথোরাইজড অ্যাডমিন এক্সেস করতে পারেন।' },
        { status: 403 }
      );
    }

    // Check DB for any custom updated admin password (set via change-password)
    const customPassDoc = await AdminSetting.findOne({ key: 'admin_password' }).lean();
    const activePassword = customPassDoc?.value || ENV_ADMIN_PASSWORD;

    if (password !== activePassword) {
      return NextResponse.json(
        { error: 'ভুল পাসওয়ার্ড! সঠিক পাসওয়ার্ড দিয়ে চেষ্টা করুন।' },
        { status: 401 }
      );
    }

    notifyAuthEvent({
      isNew: false,
      email: AUTHORIZED_ADMIN_EMAIL,
      name: 'Joy Chandra Uday',
      source: 'অ্যাডমিন API লগইন',
      provider: 'admin-api',
    });

    return NextResponse.json({
      success: true,
      message: 'অ্যাডমিন ভেরিফিকেশন সফল হয়েছে!',
      token: Buffer.from(`${cleanEmail}:${Date.now()}`).toString('base64'),
      user: {
        email: AUTHORIZED_ADMIN_EMAIL,
        name: 'Joy Chandra Uday',
        role: 'super_admin',
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}

