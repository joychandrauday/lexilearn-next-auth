import { timingSafeEqual } from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import UserProfile from '@/lib/models/UserProfile';
import SubscriberLead from '@/lib/models/SubscriberLead';

export const runtime = 'nodejs';

/** Same admin auth as /api/admin/daily-data: x-owlprep-key === OWL_PREP_ADMIN_KEY. */
function isAuthorized(req: NextRequest): boolean {
  const expected = process.env.OWL_PREP_ADMIN_KEY;
  const provided = req.headers.get('x-owlprep-key');
  if (!expected || !provided) return false;

  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

function parsePositiveInt(value: string | null, fallback: number): number {
  const n = Number.parseInt(value || '', 10);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

// GET /api/admin/leads?page=1&limit=50
// Registered users (UserProfile), newest first. Explicit field whitelist —
// password hashes and other profile fields are never serialized.
export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ ok: false, error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const page = parsePositiveInt(searchParams.get('page'), 1);
  const limit = Math.min(parsePositiveInt(searchParams.get('limit'), 50), 200);
  const skip = (page - 1) * limit;

  try {
    await connectDb();

    // Whitelist projection only: credential fields are never selected,
    // so hashes can never reach the response.
    const [total, users] = await Promise.all([
      UserProfile.countDocuments({}),
      UserProfile.find({})
        .select('name email targetExam lastActiveAt createdAt')
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
    ]);

    // Acquisition source lives on SubscriberLead (set on OAuth sign-in and
    // by the email-capture prompt); 'unknown' when no lead record exists.
    const emails = (users as any[]).map((u) => u.email);
    const leadDocs = emails.length
      ? await SubscriberLead.find({ email: { $in: emails } }).select('email source').lean()
      : [];
    const sourceByEmail = new Map((leadDocs as any[]).map((l) => [l.email, l.source]));

    const leads = (users as any[]).map((u) => ({
      name: u.name || '',
      email: u.email,
      targetExam: u.targetExam || '',
      source: sourceByEmail.get(u.email) || 'unknown',
      createdAt: u.createdAt ?? null,
      lastActiveAt: u.lastActiveAt ?? null,
    }));

    return NextResponse.json({
      ok: true,
      leads,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.max(1, Math.ceil(total / limit)),
      },
    });
  } catch (error: any) {
    console.error('GET /api/admin/leads error:', error);
    return NextResponse.json(
      { ok: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
