import { NextRequest } from 'next/server';
import { connectDb } from '@/lib/db';
import FeedbackRequest, {
  FEEDBACK_PRIORITIES,
  FEEDBACK_STATUSES,
  FEEDBACK_TYPES,
} from '@/lib/models/FeedbackRequest';
import FeedbackComment from '@/lib/models/FeedbackComment';
import {
  apiError,
  apiOk,
  authorizeAdmin,
  parseJsonWithLimit,
  parsePagination,
  recordAuditLog,
} from '@/lib/admin/api-guard';
import { notifyFeedbackStatus } from '@/lib/notify';

export const runtime = 'nodejs';

const ALLOWED_TRANSITIONS: Record<string, string[]> = {
  new: ['reviewing', 'planned', 'rejected'],
  reviewing: ['planned', 'in-progress', 'rejected', 'new'],
  planned: ['in-progress', 'done', 'rejected'],
  'in-progress': ['done', 'planned', 'rejected'],
  done: ['reviewing'],
  rejected: ['reviewing'],
};

/** GET /api/admin/feedback - queue, filters, counts, optional ?id= detail. */
export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  const sp = new URL(req.url).searchParams;
  const id = sp.get('id');

  if (id) {
    const item = await FeedbackRequest.findById(id).lean();
    if (!item) return apiError('Feedback not found', 404);
    const comments = await FeedbackComment.find({ feedbackId: id }).sort({ createdAt: 1 }).lean();
    return apiOk({ item, comments });
  }

  const status = sp.get('status') || '';
  const type = sp.get('type') || '';
  const priority = sp.get('priority') || '';
  const q = (sp.get('q') || '').trim();
  const { page, limit, skip } = parsePagination(req, 25, 100);

  const filter: Record<string, any> = {};
  if (status && status !== 'all') filter.status = status;
  if (type && type !== 'all') filter.type = type;
  if (priority && priority !== 'all') filter.priority = priority;
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ title: rx }, { description: rx }, { requesterEmail: rx }];
  }

  const [total, items, statusRows, typeRows] = await Promise.all([
    FeedbackRequest.countDocuments(filter),
    FeedbackRequest.find(filter).sort({ priority: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    FeedbackRequest.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    FeedbackRequest.aggregate([{ $group: { _id: '$type', n: { $sum: 1 } } }]),
  ]);

  const statusCounts: Record<string, number> = {};
  for (const r of statusRows as any[]) statusCounts[r._id] = r.n;
  const typeCounts: Record<string, number> = {};
  for (const r of typeRows as any[]) typeCounts[r._id] = r.n;

  return apiOk({
    items,
    statusCounts,
    typeCounts,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

/** PATCH /api/admin/feedback - priority/reply/status + requester notification. */
export async function PATCH(req: NextRequest) {
  const startedAt = Date.now();
  const auth = await authorizeAdmin(req, 'content-write');
  if ('response' in auth) return auth.response;

  const parsed = await parseJsonWithLimit(req, 64 * 1024);
  if ('response' in parsed) return parsed.response;
  const body = parsed.body as Record<string, any>;

  const id = String(body.id || '');
  if (!id) return apiError('id is required', 400);

  await connectDb();
  const doc: any = await FeedbackRequest.findById(id);
  if (!doc) return apiError('Feedback not found', 404);

  const before = { status: doc.status, priority: doc.priority };
  let statusChanged = false;

  if (body.status !== undefined) {
    const next = String(body.status);
    if (!FEEDBACK_STATUSES.includes(next as any)) return apiError('Invalid status', 400);
    if (next !== doc.status) {
      const allowed = ALLOWED_TRANSITIONS[doc.status] || [];
      if (!allowed.includes(next)) {
        return apiError(
          `অনুমোদিত ধাপ নয়: ${doc.status} → ${next}। অনুমোদিত: ${allowed.join(', ') || 'নেই'}`,
          400
        );
      }
      doc.status = next;
      statusChanged = true;
      doc.statusHistory = [
        ...(doc.statusHistory || []),
        {
          status: next,
          note: String(body.statusNote || body.customMessage || '').slice(0, 500),
          by: auth.ctx.actor,
          at: new Date(),
        },
      ];
    }
  }

  if (body.priority !== undefined) {
    const p = String(body.priority);
    if (!FEEDBACK_PRIORITIES.includes(p as any)) return apiError('Invalid priority', 400);
    doc.priority = p;
  }
  if (body.adminReply !== undefined) doc.adminReply = String(body.adminReply).slice(0, 2000);
  if (body.releaseUrl !== undefined) doc.releaseUrl = String(body.releaseUrl).slice(0, 500);
  if (body.releaseNote !== undefined) doc.releaseNote = String(body.releaseNote).slice(0, 1000);
  if (body.duplicateOf !== undefined) doc.duplicateOf = body.duplicateOf || null;

  let emailResult: any = null;
  if (statusChanged) {
    doc.lastNotifiedStatus = doc.status;
    await doc.save();
    emailResult = (await notifyFeedbackStatus(doc, { customMessage: body.customMessage })).email;
  } else {
    await doc.save();
  }

  if (String(body.comment || '').trim()) {
    await FeedbackComment.create({
      feedbackId: doc._id,
      authorEmail: auth.ctx.actor,
      authorName: 'অ্যাডমিন',
      authorRole: 'admin',
      body: String(body.comment).trim(),
      isInternal: Boolean(body.isInternal),
    });
  }

  const snapshot = {
    id: String(doc._id),
    status: doc.status,
    priority: doc.priority,
    email: emailResult ? { status: emailResult.status, provider: emailResult.provider, error: emailResult.error } : null,
  };

  await recordAuditLog({
    ctx: auth.ctx,
    method: 'PATCH',
    endpoint: '/api/admin/feedback',
    payloadHash: parsed.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: String(doc._id),
    responseSnapshot: snapshot,
    startedAt,
  });

  return apiOk({
    item: doc.toObject(),
    changed: { status: before.status !== doc.status, priority: before.priority !== doc.priority },
    email: emailResult,
  });
}
