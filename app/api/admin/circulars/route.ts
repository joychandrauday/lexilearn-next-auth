import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import Circular from '../../../../lib/models/Circular';
import { auth } from '../../../../lib/auth';
import { adminEmailsConfigured, isAdminEmail } from '../../../../lib/config/admin';

/** Same access rule as the rest of /admin (see admin/date-events). */
async function guard(): Promise<NextResponse | null> {
  if (!adminEmailsConfigured()) return null;
  const session = await auth();
  if (!isAdminEmail(session?.user?.email)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
  }
  return null;
}

function parseDate(value: any, field: string): Date | null {
  if (value === null || value === undefined || value === '') return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw new Error(`${field}: invalid date`);
  return d;
}

export async function GET() {
  const denied = await guard();
  if (denied) return denied;
  await connectDb();
  const circulars = await Circular.find({}).sort({ deadline: 1, createdAt: -1 }).lean();
  return NextResponse.json({ success: true, circulars });
}

export async function POST(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  try {
    await connectDb();
    const body = await req.json();

    const titleBn = String(body.titleBn || '').trim();
    const organisation = String(body.organisation || '').trim();
    const sourceUrl = String(body.sourceUrl || '').trim();
    const sourceName = String(body.sourceName || '').trim();
    const lastCheckedAt = parseDate(body.lastCheckedAt, 'lastCheckedAt');

    // Trust rule: never publish a date without a source and a check date.
    if (!titleBn || !organisation) throw new Error('titleBn and organisation required');
    if (!sourceUrl) throw new Error('সূত্র (sourceUrl) ছাড়া সার্কুলার প্রকাশ করা যাবে না');
    if (!sourceName) throw new Error('সূত্রের নাম (sourceName) আবশ্যক');
    if (!lastCheckedAt) throw new Error('শেষ যাচাইয়ের তারিখ (lastCheckedAt) আবশ্যক');

    const doc = {
      titleBn,
      organisation,
      category: body.category || 'other',
      posts: String(body.posts || '').trim(),
      deadline: parseDate(body.deadline, 'deadline'),
      examDate: parseDate(body.examDate, 'examDate'),
      sourceUrl,
      sourceName,
      lastCheckedAt,
      status: body.status || 'open',
      noteBn: String(body.noteBn || '').trim(),
    };

    const saved = body._id
      ? await Circular.findByIdAndUpdate(body._id, { $set: doc }, { new: true })
      : await Circular.create(doc);

    return NextResponse.json({ success: true, circular: saved });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 400 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  await connectDb();
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ success: false, error: 'id required' }, { status: 400 });
  const deleted = await Circular.findByIdAndDelete(id);
  return NextResponse.json({ success: true, deleted: Boolean(deleted) });
}
