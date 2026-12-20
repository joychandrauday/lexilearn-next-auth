import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import DateEvent from '../../../../lib/models/DateEvent';
import TodayEdition from '../../../../lib/models/TodayEdition';
import { auth } from '../../../../lib/auth';
import { isAdminIdentity } from '../../../../lib/config/admin';

/**
 * Admin CRUD for DateEvent.
 *
 * Access: signed-in admin session (allowlisted email or role ADMIN). The
 * shared proxy.ts guard is the first line; this is defence in depth so the
 * handler is never open even if the proxy matcher changes.
 */
async function guard(): Promise<NextResponse | null> {
  const session = await auth().catch(() => null);
  if (!session?.user?.email) {
    return NextResponse.json({ success: false, error: 'লগইন করুন' }, { status: 401 });
  }
  if (!isAdminIdentity(session.user.email, session.user.role)) {
    return NextResponse.json({ success: false, error: 'অ্যাডমিন অনুমতি নেই' }, { status: 403 });
  }
  return null;
}

function parseEventBody(body: any) {
  const monthDay = String(body.monthDay || '').trim();
  if (!/^\d{2}-\d{2}$/.test(monthDay)) throw new Error('monthDay must be MM-DD');
  const titleBn = String(body.titleBn || '').trim();
  if (!titleBn) throw new Error('titleBn required');
  const summaryBn = String(body.summaryBn || '').trim();
  if (!summaryBn) throw new Error('summaryBn required');
  const sourceName = String(body.sourceName || '').trim();
  if (!sourceName) throw new Error('sourceName required');

  const toList = (v: any) =>
    Array.isArray(v)
      ? v.map((x) => String(x).trim()).filter(Boolean)
      : String(v || '')
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean);

  return {
    monthDay,
    titleBn,
    titleEn: String(body.titleEn || '').trim(),
    year: body.year ? Number(body.year) : null,
    category: body.category || 'national',
    summaryBn,
    examNoteBn: String(body.examNoteBn || '').trim(),
    topicKeys: toList(body.topicKeys),
    questionIds: toList(body.questionIds),
    sourceName,
    sourceUrl: String(body.sourceUrl || '').trim(),
    verified: body.verified !== false,
    priority: body.priority != null ? Number(body.priority) : 50,
  };
}

export async function GET(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  await connectDb();
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  const filter: any = {};
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ titleBn: rx }, { titleEn: rx }, { monthDay: rx }, { topicKeys: rx }];
  }
  const events = await DateEvent.find(filter).sort({ monthDay: 1, priority: -1 }).lean();
  return NextResponse.json({ success: true, events });
}

export async function POST(req: NextRequest) {
  const denied = await guard();
  if (denied) return denied;
  try {
    await connectDb();
    const body = await req.json();
    const doc = parseEventBody(body);

    let saved;
    if (body._id) {
      saved = await DateEvent.findByIdAndUpdate(body._id, { $set: doc }, { new: true });
      if (!saved) return NextResponse.json({ success: false, error: 'Not found' }, { status: 404 });
      // curation changed -> regenerate today's edition if affected
      await TodayEdition.deleteMany({ date: { $regex: `^\\d{4}-${doc.monthDay}$` } });
    } else {
      saved = await DateEvent.findOneAndUpdate(
        { monthDay: doc.monthDay, titleBn: doc.titleBn },
        { $set: doc },
        { upsert: true, new: true }
      );
      await TodayEdition.deleteMany({ date: { $regex: `^\\d{4}-${doc.monthDay}$` } });
    }

    return NextResponse.json({ success: true, event: saved });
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
  const deleted = await DateEvent.findByIdAndDelete(id);
  if (deleted) await TodayEdition.deleteMany({ date: { $regex: `^\\d{4}-${deleted.monthDay}$` } });
  return NextResponse.json({ success: true, deleted: Boolean(deleted) });
}
