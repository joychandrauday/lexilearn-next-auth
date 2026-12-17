import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../../lib/db';
import { auth } from '../../../../../lib/auth';
import Baghdhara from '../../../../../lib/models/Baghdhara';

// Fields a user may change through the API.
const EDITABLE_FIELDS = ['idiom', 'meaning', 'exam', 'examTags', 'example', 'verificationScore', 'verificationStatus'] as const;

async function requireEditor(id: string) {
  const session = await auth();
  const email = session?.user?.email?.toLowerCase().trim();
  if (!email) {
    return { error: NextResponse.json({ error: 'লগইন আবশ্যক' }, { status: 401 }) };
  }

  await connectDb();
  const item = await Baghdhara.findById(id);
  if (!item) {
    return { error: NextResponse.json({ error: 'Not found' }, { status: 404 }) };
  }

  const isAdmin = String((session?.user as any)?.role || '').toUpperCase() === 'ADMIN';
  if (item.userEmail && item.userEmail.toLowerCase() !== email && !isAdmin) {
    return { error: NextResponse.json({ error: 'এই বাগধারা সম্পাদনার অনুমতি নেই' }, { status: 403 }) };
  }

  return { item, isAdmin };
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    await connectDb();
    const item = await Baghdhara.findById(id).lean();
    if (!item) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }
    return NextResponse.json({ data: item });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { error } = await requireEditor(id);
    if (error) return error;

    const body = await req.json();
    const update: Record<string, unknown> = {};
    for (const field of EDITABLE_FIELDS) {
      if (body[field] !== undefined) update[field] = body[field];
    }

    const updated = await Baghdhara.findByIdAndUpdate(
      id,
      { $set: update },
      { new: true, runValidators: true }
    );

    return NextResponse.json({ success: true, data: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { error } = await requireEditor(id);
    if (error) return error;

    await Baghdhara.findByIdAndDelete(id);

    return NextResponse.json({ success: true, message: 'Deleted successfully' });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
