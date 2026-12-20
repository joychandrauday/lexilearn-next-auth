import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDb } from '@/lib/db';
import NewsletterSubscriber from '@/lib/models/NewsletterSubscriber';
import NewsletterCampaign from '@/lib/models/NewsletterCampaign';
import NewsletterDelivery from '@/lib/models/NewsletterDelivery';
import {
  apiError,
  apiOk,
  authorizeAdmin,
  parseJsonWithLimit,
  parsePagination,
  recordAuditLog,
} from '@/lib/admin/api-guard';
import { NEWSLETTER_TEMPLATES, renderCampaignHtml } from '@/lib/newsletter/templates';
import { sendEmail, mailProviderInfo } from '@/lib/email';

export const runtime = 'nodejs';

const SEND_CAP = 200;

function maskEmail(email: string): string {
  const [local, domain] = String(email || '').split('@');
  if (!domain) return '***';
  return `${local.slice(0, 2)}***@${domain}`;
}

function isMasked(ctx: { keyType: string; actor: string }) {
  return ctx.keyType === 'muse' || ctx.actor.toLowerCase().includes('muse');
}

function csvEscape(value: unknown): string {
  const s = String(value ?? '');
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

function toCsv(rows: Array<Record<string, unknown>>, columns: string[]): string {
  return `\uFEFF${columns.join(',')}\r\n${rows.map((r) => columns.map((c) => csvEscape(r[c])).join(',')).join('\r\n')}`;
}

function unsubscribeUrl(token: string): string {
  return `https://growwithowl.com/unsubscribe?token=${encodeURIComponent(token)}`;
}

export async function GET(req: NextRequest) {
  const auth = await authorizeAdmin(req, 'read');
  if ('response' in auth) return auth.response;

  await connectDb();
  const sp = new URL(req.url).searchParams;
  const resource = sp.get('resource') || 'summary';
  const mask = isMasked(auth.ctx);

  if (resource === 'subscribers') {
    const q = (sp.get('q') || '').trim();
    const status = sp.get('status') || '';
    const segment = sp.get('segment') || '';
    const filter: Record<string, any> = {};
    if (q) {
      const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
      filter.$or = [{ email: rx }, { name: rx }, { source: rx }];
    }
    if (status && status !== 'all') filter.status = status;
    if (segment && segment !== 'all') filter.segments = segment;

    const { page, limit, skip } = parsePagination(req, 25, 200);
    const wantCsv = sp.get('export') === 'csv';
    const [total, docs, statusRows] = await Promise.all([
      NewsletterSubscriber.countDocuments(filter),
      NewsletterSubscriber.find(filter).sort({ createdAt: -1 }).skip(wantCsv ? 0 : skip).limit(wantCsv ? 10000 : limit).lean(),
      NewsletterSubscriber.aggregate([{ $group: { _id: '$status', n: { $sum: 1 } } }]),
    ]);
    const statusCounts: Record<string, number> = {};
    for (const r of statusRows as any[]) statusCounts[r._id] = r.n;

    const rows = (docs as any[]).map((s) => ({
      email: mask ? maskEmail(s.email) : s.email,
      name: mask ? '***' : s.name || '',
      status: s.status,
      segments: (s.segments || []).join('|'),
      source: s.source || '',
      subscribedAt: s.subscribedAt ? new Date(s.subscribedAt).toISOString() : '',
      unsubscribedAt: s.unsubscribedAt ? new Date(s.unsubscribedAt).toISOString() : '',
      unsubscribeUrl: mask ? '' : unsubscribeUrl(s.token),
    }));

    if (wantCsv) {
      const csv = toCsv(rows, ['email', 'name', 'status', 'segments', 'source', 'subscribedAt', 'unsubscribedAt']);
      return new NextResponse(csv, {
        headers: {
          'Content-Type': 'text/csv; charset=utf-8',
          'Content-Disposition': `attachment; filename="owlprep-newsletter-${new Date().toISOString().slice(0, 10)}.csv"`,
        },
      });
    }

    return apiOk({
      items: rows,
      statusCounts,
      masked: mask,
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  }

  if (resource === 'campaigns') {
    const { page, limit, skip } = parsePagination(req, 20, 100);
    const [total, items] = await Promise.all([
      NewsletterCampaign.countDocuments({}),
      NewsletterCampaign.find({}).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    ]);
    return apiOk({ items, pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) } });
  }

  if (resource === 'deliveries') {
    const campaignId = sp.get('campaignId') || '';
    if (!campaignId) return apiError('campaignId required', 400);
    const { page, limit, skip } = parsePagination(req, 50, 200);
    const [total, items] = await Promise.all([
      NewsletterDelivery.countDocuments({ campaignId }),
      NewsletterDelivery.find({ campaignId }).sort({ sentAt: -1 }).skip(skip).limit(limit).lean(),
    ]);
    return apiOk({
      items: (items as any[]).map((d) => ({ ...d, email: mask ? maskEmail(d.email) : d.email })),
      pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
    });
  }

  const [total, active, unsubscribed, campaigns, segments, recentDeliveries] = await Promise.all([
    NewsletterSubscriber.countDocuments({}),
    NewsletterSubscriber.countDocuments({ status: 'active' }),
    NewsletterSubscriber.countDocuments({ status: 'unsubscribed' }),
    NewsletterCampaign.find({}).sort({ createdAt: -1 }).limit(10).lean(),
    NewsletterSubscriber.distinct('segments'),
    NewsletterDelivery.find({}).sort({ sentAt: -1 }).limit(20).lean(),
  ]);

  return apiOk({
    counts: { total, active, unsubscribed },
    campaigns,
    segments: (segments as string[]).filter(Boolean),
    recentDeliveries: (recentDeliveries as any[]).map((d) => ({
      ...d,
      email: mask ? maskEmail(d.email) : d.email,
    })),
    templates: NEWSLETTER_TEMPLATES,
    mail: mailProviderInfo(),
  });
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const auth = await authorizeAdmin(req, 'content-write');
  if ('response' in auth) return auth.response;

  const parsed = await parseJsonWithLimit(req, 2 * 1024 * 1024);
  if ('response' in parsed) return parsed.response;
  const body = parsed.body as Record<string, any>;
  const action = String(body.action || '');

  // Sending mail (even a test) is reserved for the full admin scope.
  if (['campaign-test', 'campaign-send', 'campaign-process-due'].includes(action) && !auth.ctx.scopes.includes('admin')) {
    return apiError('Forbidden: admin scope required for sending', 403);
  }

  try {
    await connectDb();
    let result: any = null;

    if (action === 'import-subscribers') {
      const text = String(body.text || '');
      const emails = [...new Set((text.match(/[^\s,;<>"']+@[^\s,;<>"']+\.[^\s,;<>"']+/g) || []).map((e) => e.toLowerCase()))];
      if (!emails.length) return apiError('কোনো বৈধ ইমেইল পাওয়া যায়নি', 400);
      if (emails.length > 5000) return apiError('একবারে সর্বোচ্চ ৫০০০ ইমেইল', 400);
      const segments = Array.isArray(body.segments)
        ? body.segments.map((s: any) => String(s).trim()).filter(Boolean).slice(0, 10)
        : String(body.segment || '').trim()
          ? [String(body.segment).trim()]
          : [];
      const source = String(body.source || 'admin-import').slice(0, 80);
      const ops = emails.map((email) => ({
        updateOne: {
          filter: { email },
          update: {
            $set: { status: 'active', unsubscribedAt: null },
            $setOnInsert: { subscribedAt: new Date(), source, token: crypto.randomBytes(24).toString('hex') },
            ...(segments.length ? { $addToSet: { segments: { $each: segments } } } : {}),
          },
          upsert: true,
        },
      }));
      const res = await NewsletterSubscriber.bulkWrite(ops as any, { ordered: false });
      result = {
        parsed: emails.length,
        inserted: res.upsertedCount || 0,
        updated: res.modifiedCount || 0,
        segments,
      };
    } else if (action === 'unsubscribe' || action === 'resubscribe') {
      const email = String(body.email || '').toLowerCase().trim();
      if (!email) return apiError('email required', 400);
      const sub: any = await NewsletterSubscriber.findOne({ email });
      if (!sub) return apiError('Subscriber not found', 404);
      if (action === 'unsubscribe') {
        sub.status = 'unsubscribed';
        sub.unsubscribedAt = new Date();
      } else {
        sub.status = 'active';
        sub.unsubscribedAt = null;
      }
      await sub.save();
      result = { email, status: sub.status, unsubscribeUrl: unsubscribeUrl(sub.token) };
    } else if (action === 'campaign-create' || action === 'campaign-update') {
      const doc: Record<string, any> = {
        title: String(body.title || '').trim().slice(0, 160),
        subject: String(body.subject || '').trim().slice(0, 200),
        preheader: String(body.preheader || '').slice(0, 300),
        htmlBody: String(body.htmlBody || '').slice(0, 200000),
        textBody: String(body.textBody || '').slice(0, 50000),
        segment: String(body.segment || 'all').slice(0, 80),
      };
      if (!doc.title || !doc.subject) return apiError('title ও subject দিন', 400);
      if (!doc.htmlBody.trim()) return apiError('ক্যাম্পেইনের HTML বডি দিন', 400);
      if (action === 'campaign-create') {
        result = await NewsletterCampaign.create({ ...doc, createdBy: auth.ctx.actor, status: 'draft' });
      } else {
        const id = String(body.id || '');
        if (!id) return apiError('id required', 400);
        const existing = await NewsletterCampaign.findById(id);
        if (!existing) return apiError('Campaign not found', 404);
        if (['sending', 'sent'].includes(existing.status)) return apiError('পাঠানো ক্যাম্পেইন আর এডিট করা যায় না', 400);
        Object.assign(existing, doc);
        result = await existing.save();
      }
    } else if (action === 'campaign-schedule') {
      const id = String(body.id || '');
      const scheduledAt = body.scheduledAt ? new Date(body.scheduledAt) : null;
      if (!id || !scheduledAt || Number.isNaN(scheduledAt.getTime())) return apiError('id ও বৈধ scheduledAt দিন', 400);
      result = await NewsletterCampaign.findByIdAndUpdate(
        id,
        { $set: { status: 'scheduled', scheduledAt } },
        { new: true }
      );
      if (!result) return apiError('Campaign not found', 404);
    } else if (action === 'campaign-cancel') {
      const id = String(body.id || '');
      result = await NewsletterCampaign.findByIdAndUpdate(id, { $set: { status: 'cancelled' } }, { new: true });
      if (!result) return apiError('Campaign not found', 404);
    } else if (action === 'campaign-test') {
      const id = String(body.id || '');
      const campaign: any = await NewsletterCampaign.findById(id);
      if (!campaign) return apiError('Campaign not found', 404);
      const to = String(body.to || (auth.ctx.actor.includes('@') ? auth.ctx.actor : process.env.ADMIN_EMAIL || '')).toLowerCase().trim();
      if (!to.includes('@')) return apiError('টেস্ট পাঠানোর ইমেইল দিন', 400);
      const testToken = 'test-unsubscribe-token';
      const mail = await sendEmail({
        to,
        subject: `[টেস্ট] ${campaign.subject}`,
        html: renderCampaignHtml({
          subject: campaign.subject,
          preheader: campaign.preheader,
          bodyHtml: campaign.htmlBody,
          unsubscribeToken: testToken,
        }),
        template: 'newsletter_test',
        relatedType: 'newsletter_campaign',
        relatedId: String(campaign._id),
      });
      campaign.testSentAt = new Date();
      await campaign.save();
      result = { to, mail };
    } else if (action === 'campaign-send' || action === 'campaign-process-due') {
      const ids: string[] = [];
      if (action === 'campaign-send') {
        if (!body.id) return apiError('id required', 400);
        ids.push(String(body.id));
      } else {
        const due = await NewsletterCampaign.find({ status: 'scheduled', scheduledAt: { $lte: new Date() } })
          .sort({ scheduledAt: 1 })
          .limit(5)
          .select('_id');
        ids.push(...due.map((d: any) => String(d._id)));
        if (!ids.length) return apiOk({ processed: 0, message: 'কোনো নির্ধারিত ক্যাম্পেইন এখন পাঠানোর সময় হয়নি' });
      }

      const reports: any[] = [];
      for (const id of ids) {
        const campaign: any = await NewsletterCampaign.findById(id);
        if (!campaign) {
          reports.push({ id, error: 'not found' });
          continue;
        }
        if (['sent', 'cancelled'].includes(campaign.status)) {
          reports.push({ id, skipped: `status ${campaign.status}` });
          continue;
        }
        if (!campaign.testSentAt) {
          reports.push({ id, error: 'আগে অ্যাডমিনকে টেস্ট সেন্ড করুন' });
          continue;
        }
        const filter: Record<string, any> = { status: 'active' };
        if (campaign.segment && campaign.segment !== 'all') filter.segments = campaign.segment;
        const subs = await NewsletterSubscriber.find(filter).sort({ createdAt: 1 }).limit(SEND_CAP).lean();
        campaign.status = 'sending';
        campaign.recipientCount = await NewsletterSubscriber.countDocuments(filter);
        await campaign.save();

        const stats = { sent: 0, failed: 0, skipped: 0, queued: 0, already: 0 };
        for (let i = 0; i < subs.length; i += 10) {
          const batch = (subs as any[]).slice(i, i + 10);
          await Promise.all(
            batch.map(async (sub) => {
              const existing = await NewsletterDelivery.findOne({ campaignId: campaign._id, email: sub.email });
              if (existing) {
                stats.already += 1;
                return;
              }
              const mail = await sendEmail({
                to: sub.email,
                subject: campaign.subject,
                html: renderCampaignHtml({
                  subject: campaign.subject,
                  preheader: campaign.preheader,
                  bodyHtml: campaign.htmlBody,
                  unsubscribeToken: sub.token,
                }),
                template: 'newsletter_campaign',
                relatedType: 'newsletter_campaign',
                relatedId: String(campaign._id),
              });
              stats[mail.status] += 1;
              await NewsletterDelivery.findOneAndUpdate(
                { campaignId: campaign._id, email: sub.email },
                {
                  $setOnInsert: {
                    campaignId: campaign._id,
                    email: sub.email,
                    status: mail.status === 'sent' ? 'sent' : mail.status === 'failed' ? 'failed' : 'skipped',
                    provider: mail.provider,
                    error: mail.error || '',
                    sentAt: new Date(),
                  },
                },
                { upsert: true }
              );
            })
          );
        }

        campaign.sentCount = (campaign.sentCount || 0) + stats.sent;
        campaign.failedCount = (campaign.failedCount || 0) + stats.failed;
        const remaining = await NewsletterSubscriber.countDocuments({
          ...filter,
          email: { $nin: (await NewsletterDelivery.distinct('email', { campaignId: campaign._id })) as any },
        });
        campaign.status = remaining > 0 ? 'sending' : 'sent';
        if (campaign.status === 'sent') campaign.sentAt = new Date();
        await campaign.save();
        reports.push({ id, recipients: subs.length, stats, remaining, status: campaign.status });
      }
      result = { processed: ids.length, reports };
    } else {
      return apiError('Unknown action', 400);
    }

    await recordAuditLog({
      ctx: auth.ctx,
      method: 'POST',
      endpoint: '/api/admin/newsletter',
      payloadHash: parsed.payloadHash,
      dryRun: false,
      statusCode: 200,
      ok: true,
      recordId: String(result?._id || result?.email || ''),
      responseSnapshot: action.startsWith('campaign')
        ? { action, id: String(result?._id || body.id || ''), status: result?.status }
        : { action, ...result },
      startedAt,
    });

    return apiOk(result);
  } catch (err: any) {
    return apiError(err?.message || 'Server error', 400);
  }
}
