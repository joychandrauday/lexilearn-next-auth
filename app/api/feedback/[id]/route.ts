import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDb } from '../../../../lib/db';
import { getRequestUserEmail } from '../../../../lib/request-user';
import { getAdminIdentity } from '../../../../lib/admin/session';
import FeedbackRequest from '../../../../lib/models/FeedbackRequest';
import FeedbackComment from '../../../../lib/models/FeedbackComment';

export const runtime = 'nodejs';

async function loadForViewer(req: NextRequest, id: string) {
  if (!mongoose.isValidObjectId(id)) return { error: 'অনুরোধটি পাওয়া যায়নি', status: 404 as const };
  const email = await getRequestUserEmail(req);
  if (!email) return { error: 'লগইন করুন আগে', status: 401 as const };
  await connectDb();
  const feedback: any = await FeedbackRequest.findById(id).lean();
  if (!feedback) return { error: 'অনুরোধটি পাওয়া যায়নি', status: 404 as const };
  const admin = await getAdminIdentity();
  const isOwner = String(feedback.requesterEmail).toLowerCase() === email;
  if (!isOwner && !admin) return { error: 'এই অনুরোধ দেখার অনুমতি নেই', status: 403 as const };
  return { feedback, isOwner, admin, email };
}

export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadForViewer(req, id);
  if ('error' in loaded) {
    return NextResponse.json({ success: false, error: loaded.error }, { status: loaded.status });
  }
  const { feedback, isOwner, admin } = loaded;

  const commentFilter: any = { feedbackId: feedback._id };
  if (!admin) commentFilter.isInternal = { $ne: true };
  const comments = await FeedbackComment.find(commentFilter).sort({ createdAt: 1 }).lean();

  return NextResponse.json({
    success: true,
    request: isOwner || admin ? feedback : { ...feedback, requesterEmail: undefined },
    comments,
    timeline: feedback.statusHistory || [],
  });
}

/** POST a reply/comment. Users can comment on their own request; admins on any. */
export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const loaded = await loadForViewer(req, id);
  if ('error' in loaded) {
    return NextResponse.json({ success: false, error: loaded.error }, { status: loaded.status });
  }
  const { feedback, admin, email } = loaded;

  const body = await req.json().catch(() => ({}));
  const text = String(body.body || '').trim();
  if (text.length < 2 || text.length > 4000) {
    return NextResponse.json({ success: false, error: 'মন্তব্য ২–৪০০০ অক্ষরের হতে হবে' }, { status: 400 });
  }

  const comment = await FeedbackComment.create({
    feedbackId: feedback._id,
    authorEmail: email,
    authorName: String(body.name || '').trim().slice(0, 80),
    authorRole: admin ? 'admin' : 'user',
    body: text,
    isInternal: Boolean(admin && body.isInternal),
  });

  return NextResponse.json({ success: true, comment }, { status: 201 });
}
