import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { connectDb } from '../../../../lib/db';
import MistakeVault from '../../../../lib/models/MistakeVault';
import { nextSm2 } from '../../../../lib/mistake-sm2';
import { getRequestUserEmail } from '../../../../lib/request-user';

const actionSchema = z.object({
  action: z.enum(['save_mistake']),
  title: z.string().min(1).max(400),
  correctMeaning: z.string().min(1).max(1200),
  userFailedAnswer: z.string().max(400).optional(),
  itemType: z.enum(['word', 'baghdhara', 'mcq']).optional(),
  exam: z.string().max(80).optional(),
  subject: z.string().max(80).optional(),
  topic: z.string().max(120).optional(),
  questionSourceId: z.string().max(120).optional(),
  notes: z.string().max(1500).optional(),
});

export async function POST(req: NextRequest) {
  const email = await getRequestUserEmail(req);
  if (!email) {
    return NextResponse.json(
      { success: false, message: 'ভুলের খাতায় সংরক্ষণ করতে লগইন করুন' },
      { status: 401 }
    );
  }

  const body = await req.json().catch(() => null);
  const parsed = actionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { success: false, message: 'অবৈধ তথ্য পাঠানো হয়েছে' },
      { status: 400 }
    );
  }

  const data = parsed.data;
  await connectDb();

  if (data.action === 'save_mistake') {
    const normalizedTitle = data.title.trim();
    const filter: any = data.questionSourceId
      ? { userEmail: email, questionSourceId: data.questionSourceId }
      : { userEmail: email, wordOrTitle: normalizedTitle };

    const existing = await MistakeVault.findOne(filter);
    if (existing) {
      existing.failureCount += 1;
      existing.lastFailedAt = new Date();
      existing.isResolved = false;
      if (data.userFailedAnswer) existing.userFailedAnswer = data.userFailedAnswer;
      if (data.notes) existing.notes = data.notes;
      (existing as any).sm2 = nextSm2((existing as any).sm2, 'again');
      await existing.save();
      return NextResponse.json({ success: true, id: String(existing._id), updated: true });
    }

    const created = await MistakeVault.create({
      userEmail: email,
      itemType: data.itemType || 'mcq',
      wordOrTitle: normalizedTitle,
      correctMeaning: data.correctMeaning.trim(),
      userFailedAnswer: data.userFailedAnswer || '',
      exam: data.exam || 'bcs',
      questionSourceId: data.questionSourceId || '',
      subject: data.subject || '',
      topic: data.topic || '',
      notes: data.notes || '',
      sm2: nextSm2(undefined, 'again'),
      failureCount: 1,
      lastFailedAt: new Date(),
      isResolved: false,
    });

    return NextResponse.json({ success: true, id: String(created._id), created: true }, { status: 201 });
  }

  return NextResponse.json({ success: false, message: 'Unsupported action' }, { status: 400 });
}
