import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import UserProfile from '../../../../lib/models/UserProfile';
import SubscriberLead from '../../../../lib/models/SubscriberLead';
import { authorizeAdmin, parsePagination, recordAuditLog } from '../../../../lib/admin/api-guard';

export const runtime = 'nodejs';

function maskEmail(email: string): string {
  const [local, domain] = String(email || '').split('@');
  if (!domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
}

function maskName(name: string): string {
  const n = String(name || '').trim();
  if (!n) return '';
  return `${n.slice(0, 1)}***`;
}

function csvEscape(value: unknown): string {
  const s = String(value ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(rows: Array<Record<string, unknown>>, columns: string[]): string {
  const head = columns.join(',');
  const body = rows
    .map((r) => columns.map((c) => csvEscape(r[c])).join(','))
    .join('\r\n');
  return `\uFEFF${head}\r\n${body}`;
}

/**
 * GET /api/admin/users?kind=users|leads&q=&page=&limit=&export=csv
 * PATCH { email, role } - change a user's role (admin scope, audited).
 */
export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  const sp = new URL(req.url).searchParams;
  const kind = sp.get('kind') === 'leads' ? 'leads' : 'users';
  const q = (sp.get('q') || '').trim();
  const role = sp.get('role') || '';
  const wantCsv = sp.get('export') === 'csv';
  const { page, limit, skip } = parsePagination(req, 25, 500);

  const mask = auth.ctx.keyType === 'muse' || auth.ctx.actor.toLowerCase().includes('muse');

  if (kind === 'users') {
    const filter: Record<string, any> = {};
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ email: rx }, { name: rx }, { targetExam: rx }];
    }
    if (role && role !== 'all') filter.role = role;

    const [total, docs] = await Promise.all([
      UserProfile.countDocuments(filter),
      UserProfile.find(filter)
        .select('name email role targetExam createdAt lastActiveAt firstTouchSource')
        .sort({ createdAt: -1 })
        .skip(wantCsv ? 0 : skip)
        .limit(wantCsv ? 5000 : limit)
        .lean(),
    ]);

    const rows = (docs as any[]).map((u) => ({
      name: mask ? maskName(u.name) : u.name || '',
      email: mask ? maskEmail(u.email) : u.email,
      role: u.role || 'STUDENT',
      targetExam: u.targetExam || '',
      source: u.firstTouchSource || '',
      createdAt: u.createdAt ? new Date(u.createdAt).toISOString() : '',
      lastActiveAt: u.lastActiveAt ? new Date(u.lastActiveAt).toISOString() : '',
    }));

    if (wantCsv) {
      const csv = toCsv(rows, ['name', 'email', 'role', 'targetExam', 'source', 'createdAt', 'lastActiveAt']);
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="owlprep-users-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    }

    return NextResponse.json({
      success: true,
      kind,
      items: rows,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
      masked: mask,
    });
  }

  // Leads
  const filter: Record<string, any> = {};
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ email: rx }, { name: rx }, { source: rx }, { targetExam: rx }];
  }
  const [total, docs] = await Promise.all([
    SubscriberLead.countDocuments(filter),
    SubscriberLead.find(filter)
      .select('email name source targetExam createdAt')
      .sort({ createdAt: -1 })
      .skip(wantCsv ? 0 : skip)
      .limit(wantCsv ? 5000 : limit)
      .lean(),
  ]);
  const rows = (docs as any[]).map((l) => ({
    email: mask ? maskEmail(l.email) : l.email,
    name: mask ? maskName(l.name) : l.name || '',
    source: l.source || '',
    targetExam: l.targetExam || '',
    createdAt: l.createdAt ? new Date(l.createdAt).toISOString() : '',
  }));

  if (wantCsv) {
    const csv = toCsv(rows, ['email', 'name', 'source', 'targetExam', 'createdAt']);
    return new NextResponse(csv, {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="owlprep-leads-${new Date().toISOString().slice(0, 10)}.csv"`,
      },
    });
  }

  return NextResponse.json({
    success: true,
    kind,
    items: rows,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    masked: mask,
  });
}

export async function PATCH(req: NextRequest) {
  const startedAt = Date.now();
  const auth = await authorizeAdmin(req, 'admin');
  if ('response' in auth) return auth.response;

  const body = await req.json().catch(() => ({}));
  const email = String(body.email || '').toLowerCase().trim();
  const role = String(body.role || '').toUpperCase();
  if (!email || !['STUDENT', 'ADMIN'].includes(role)) {
    return NextResponse.json({ success: false, error: 'email ও role (STUDENT/ADMIN) দিন' }, { status: 400 });
  }

  await connectDb();
  const target = await UserProfile.findOne({ email });
  if (!target) return NextResponse.json({ success: false, error: 'ইউজার পাওয়া যায়নি' }, { status: 404 });

  const previous = target.role || 'STUDENT';
  if (previous === 'ADMIN' && role === 'STUDENT') {
    const adminCount = await UserProfile.countDocuments({ role: 'ADMIN' });
    if (adminCount <= 1) {
      return NextResponse.json({ success: false, error: 'শেষ অ্যাডমিনকে নামানো যাবে না' }, { status: 400 });
    }
  }

  target.role = role;
  await target.save();

  await recordAuditLog({
    ctx: auth.ctx,
    method: 'PATCH',
    endpoint: '/api/admin/users',
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: email,
    responseSnapshot: { email, from: previous, to: role },
    startedAt,
  });

  return NextResponse.json({ success: true, email, role, previous });
}
