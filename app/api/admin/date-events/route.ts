import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import DateEvent from '../../../../lib/models/DateEvent';
import TodayEdition from '../../../../lib/models/TodayEdition';
import { auth } from '../../../../lib/auth';
import { adminEmailsConfigured, isAdminEmail } from '../../../../lib/config/admin';

/**
 * Admin CRUD for DateEvent.
 *
 * Access follows the existing /admin pattern: if ADMIN_EMAILS is configured,
 * a matching NextAuth session is required; if the allowlist is not configured
 * (as on the current deployment) admin surfaces stay open like the rest of
 * /admin. Configure ADMIN_EMAILS on Vercel to lock this down.
 */
async function guard(): Promise<NextResponse | null> {
  if (!adminEmailsConfigured()) return null;
  const session = await auth();
  if (!isAdminEmail(session?.user?.email)) {
    return NextResponse.json({ success: false, error: 'Unauthorized' }, { status: 401 });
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
