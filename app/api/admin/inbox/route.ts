import { NextRequest } from 'next/server';
import { connectDb } from '@/lib/db';
import InboundEmail from '@/lib/models/InboundEmail';
import FeedbackRequest from '@/lib/models/FeedbackRequest';
import {
  apiError,
  apiOk,
  authorizeAdmin,
  parseJsonWithLimit,
  parsePagination,
  recordAuditLog,
} from '@/lib/admin/api-guard';
import { convertToFeedback, imapProviderInfo, replyToInbound, syncInbox } from '@/lib/imap';

export const runtime = 'nodejs';
export const maxDuration = 60;

function maskEmail(email: string): string {
  const [local, domain] = String(email || '').split('@');
  if (!domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
}

/** GET /api/admin/inbox?status=&q=&page= or ?id= */
export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  const sp = new URL(req.url).searchParams;
  const id = sp.get('id');
  const mask = auth.ctx.keyType === 'muse' || auth.ctx.actor.toLowerCase().includes('muse');

  if (id) {
    const item: any = await InboundEmail.findById(id).lean();
    if (!item) return apiError('Mail not found', 404);
    const feedback = item.feedbackId ? await FeedbackRequest.findById(item.feedbackId).lean() : null;
    return apiOk({
      item: { ...item, fromEmail: mask ? maskEmail(item.fromEmail) : item.fromEmail },
      feedback: feedback ? { id: String((feedback as any)._id), status: (feedback as any).status } : null,
    });
  }

  const status = sp.get('status') || '';
  const q = (sp.get('q') || '').trim();
  const { page, limit, skip } = parsePagination(req, 25, 100);
  const filter: Record<string, any> = {};
  if (status && status !== 'all') filter.status = status;
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ subject: rx }, { fromEmail: rx }, { text: rx }];
  }

  const [total, items, statusRows] = await Promise.all([
    InboundEmail.countDocuments(filter),
    InboundEmail.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    InboundEmail.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
  ]);
  const statusCounts: Record<string, number> = {};
  for (const r of statusRows as any[]) statusCounts[r._id] = r.n;

  return apiOk({
    items: (items as any[]).map((m) => ({
      ...m,
      fromEmail: mask ? maskEmail(m.fromEmail) : m.fromEmail,
    })),
    statusCounts,
    imap: { configured: imapProviderInfo().configured, needs: imapProviderInfo().needs },
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    masked: mask,
  });
}

/** POST /api/admin/inbox - sync | mark | convert-feedback | reply */
export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const auth = await authorizeAdmin(req, 'content-write');
  if ('response' in auth) return auth.response;

  const parsed = await parseJsonWithLimit(req, 128 * 1024);
  if ('response' in parsed) return parsed.response;
  const body = parsed.body as Record<string, any>;
  const action = String(body.action || '');

  try {
    let result: any;
    if (action === 'sync') {
      result = await syncInbox({ limit: Number(body.limit) || 20 });
      if (!result.ok) return apiError(`IMAP কনফিগার নেই: ${(result.needs || []).join(', ')}`, 503);
    } else if (action === 'mark') {
      const status = String(body.status || '');
      if (!['new', 'read', 'archived'].includes(status)) return apiError('Invalid status', 400);
      await connectDb();
      result = await InboundEmail.findByIdAndUpdate(body.id, { $set: { status } }, { new: true }).lean();
      if (!result) return apiError('Mail not found', 404);
    } else if (action === 'convert-feedback') {
      await connectDb();
      const doc: any = await InboundEmail.findById(body.id);
      if (!doc) return apiError('Mail not found', 404);
      const feedbackId = await convertToFeedback(doc, auth.ctx.actor);
      result = { feedbackId: String(feedbackId), status: doc.status };
    } else if (action === 'reply') {
      result = await replyToInbound(String(body.id || ''), String(body.body || ''), auth.ctx.actor);
    } else {
      return apiError('Unknown action', 400);
    }

    await recordAuditLog({
      ctx: auth.ctx,
      method: 'POST',
      endpoint: '/api/admin/inbox',
      payloadHash: parsed.payloadHash,
      dryRun: false,
      statusCode: 200,
      ok: true,
      recordId: String(body.id || ''),
      responseSnapshot:
        action === 'sync'
          ? { fetched: result.fetched, inserted: result.inserted, statuses: result.statuses }
          : action === 'reply'
            ? { mail: result.mail?.status, provider: result.mail?.provider }
            : { action, id: String(body.id || '') },
      startedAt,
    });

    return apiOk(
      action === 'reply'
        ? { mail: result.mail, item: result.item }
        : result
    );
  } catch (err: any) {
    return apiError(String(err?.message || err).slice(0, 300), 400);
  }
}
