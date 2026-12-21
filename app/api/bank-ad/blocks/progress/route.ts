import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { connectDb } from '@/lib/db';
import BankAdBlockProgress from '@/lib/models/BankAdBlockProgress';

const VALID_STATUSES = new Set(['Not Started', 'In Progress', 'Done', 'Needs Revision']);

export async function PATCH(req: Request) {
  try {
    const session = await auth();
    const email = session?.user?.email?.toLowerCase().trim();
    if (!email) {
      return NextResponse.json(
        { error: 'অগ্রগতি সংরক্ষণ করতে অনুগ্রহ করে লগইন করুন' },
        { status: 401 }
      );
    }

    await connectDb();
    const body = await req.json().catch(() => ({}));
    const { blockId, status, actualMinutes, addMinutes, confidence, notes } = body || {};

    if (!blockId || typeof blockId !== 'string') {
      return NextResponse.json({ error: 'ব্লক আইডি পাওয়া যায়নি' }, { status: 400 });
    }

    if (status !== undefined && !VALID_STATUSES.has(status)) {
      return NextResponse.json({ error: 'অকার্যকর স্ট্যাটাস' }, { status: 400 });
    }

    const setFields: Record<string, unknown> = {};
    const incFields: Record<string, number> = {};
    const setOnInsertFields: Record<string, unknown> = {
      userEmail: email,
      blockId,
    };

    if (status !== undefined) {
      setFields.status = status;
    } else {
      setOnInsertFields.status = 'Not Started';
    }

    if (typeof addMinutes === 'number' && Number.isFinite(addMinutes) && addMinutes > 0) {
      incFields.actualMinutes = Math.round(addMinutes);
    } else if (typeof actualMinutes === 'number' && Number.isFinite(actualMinutes) && actualMinutes >= 0) {
      setFields.actualMinutes = Math.round(actualMinutes);
    } else {
      setOnInsertFields.actualMinutes = 0;
    }

    if (typeof confidence === 'number' && Number.isFinite(confidence)) {
      setFields.confidence = Math.max(0, Math.min(5, Math.round(confidence)));
    } else {
      setOnInsertFields.confidence = 0;
    }

    if (notes !== undefined) {
      setFields.notes = String(notes);
    } else {
      setOnInsertFields.notes = '';
    }

    const update: Record<string, unknown> = {};
    if (Object.keys(setFields).length > 0) update.$set = setFields;
    if (Object.keys(incFields).length > 0) update.$inc = incFields;
    if (Object.keys(setOnInsertFields).length > 0) update.$setOnInsert = setOnInsertFields;

    const doc = await BankAdBlockProgress.findOneAndUpdate(
      { userEmail: email, blockId },
      update,
      { upsert: true, new: true }
    );
    return NextResponse.json({ progress: doc });
  } catch (err) {
    console.error('[bank-ad/blocks/progress PATCH]', err);
    return NextResponse.json({ error: 'অগ্রগতি সংরক্ষণ করতে ব্যর্থ হয়েছে' }, { status: 500 });
  }
}
