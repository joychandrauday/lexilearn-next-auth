import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { connectDb } from '@/lib/db';
import BankAdBlockProgress from '@/lib/models/BankAdBlockProgress';

export async function PATCH(req: Request) {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase().trim();
  if (!email) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  await connectDb();
  const body = await req.json();
  const { blockId, status, actualMinutes, confidence, notes } = body || {};
  if (!blockId) return NextResponse.json({ error: 'blockId required' }, { status: 400 });

  const setFields: Record<string, unknown> = {};
  const setOnInsertFields: Record<string, unknown> = {
    userEmail: email,
    blockId,
  };

  if (status !== undefined) {
    setFields.status = status;
  } else {
    setOnInsertFields.status = 'Not Started';
  }

  if (actualMinutes !== undefined) {
    setFields.actualMinutes = actualMinutes;
  } else {
    setOnInsertFields.actualMinutes = 0;
  }

  if (confidence !== undefined) {
    setFields.confidence = confidence;
  } else {
    setOnInsertFields.confidence = 0;
  }

  if (notes !== undefined) {
    setFields.notes = notes;
  } else {
    setOnInsertFields.notes = '';
  }

  const update: Record<string, unknown> = {};
  if (Object.keys(setFields).length > 0) update.$set = setFields;
  if (Object.keys(setOnInsertFields).length > 0) update.$setOnInsert = setOnInsertFields;

  const doc = await BankAdBlockProgress.findOneAndUpdate(
    { userEmail: email, blockId },
    update,
    { upsert: true, new: true }
  );
  return NextResponse.json({ progress: doc });
}
