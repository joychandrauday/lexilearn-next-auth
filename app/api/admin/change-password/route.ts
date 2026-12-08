import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import AdminSetting from '../../../../lib/models/AdminSetting';

// Same rule as app/api/admin/auth/route.ts: credentials come ONLY from env
// vars. No hardcoded default email/password and no 'admin1234' fallback.
const AUTHORIZED_ADMIN_EMAIL = process.env.ADMIN_EMAIL;
const ENV_ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;

export async function OPTIONS() {
  return new NextResponse(null, { status: 204 });
}

export async function POST(req: NextRequest) {
  try {
    if (!AUTHORIZED_ADMIN_EMAIL || !ENV_ADMIN_PASSWORD) {
      return NextResponse.json(
        { success: false, error: 'অ্যাডমিন সেটআপ হয়নি — Vercel-এ ADMIN_EMAIL ও ADMIN_PASSWORD বসান (docs/admin-setup.md দেখুন)।' },
        { status: 503 }
      );
    }

    await connectDb();
    const body = await req.json();
    const { email, currentPassword, newPassword } = body;

    if (!email || !currentPassword || !newPassword) {
      return NextResponse.json(
        { success: false, error: 'বর্তমান পাসওয়ার্ড এবং নতুন পাসওয়ার্ড আবশ্যক' },
        { status: 400 }
      );
    }

    if (email.trim().toLowerCase() !== AUTHORIZED_ADMIN_EMAIL.toLowerCase()) {
      return NextResponse.json(
        { success: false, error: 'অননুমোদিত ইমেইল অ্যাকাউন্ট' },
        { status: 403 }
      );
    }

    if (newPassword.trim().length < 6) {
      return NextResponse.json(
        { success: false, error: 'নতুন পাসওয়ার্ড ন্যূনতম ৬ অক্ষরের হতে হবে' },
        { status: 400 }
      );
    }

    // Verify current password (DB custom password, else the env password)
    const customPassDoc = await AdminSetting.findOne({ key: 'admin_password' }).lean();
    const activePassword = customPassDoc?.value || ENV_ADMIN_PASSWORD;

    if (currentPassword !== activePassword) {
      return NextResponse.json(
        { success: false, error: 'বর্তমান পাসওয়ার্ড সঠিক নয়' },
        { status: 401 }
      );
    }

    // Save new password to DB
    await AdminSetting.findOneAndUpdate(
      { key: 'admin_password' },
      { value: newPassword.trim(), updatedAt: new Date() },
      { upsert: true, new: true }
    );

    return NextResponse.json({
      success: true,
      message: 'অ্যাডমিন পাসওয়ার্ড সফলভাবে পরিবর্তিত হয়েছে! পরবর্তী লগইনে নতুন পাসওয়ার্ড ব্যবহার করুন।',
    });
  } catch (err: any) {
    console.error('POST /api/admin/change-password error:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}
