import { NextResponse } from 'next/server';
import { auth } from '@/lib/auth';
import { connectDb } from '@/lib/db';
import BankAdPlanBlock from '@/lib/models/BankAdPlanBlock';
import BankAdBlockProgress from '@/lib/models/BankAdBlockProgress';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await connectDb();
    const session = await auth();
    const email = session?.user?.email?.toLowerCase().trim();

    const blocks = await BankAdPlanBlock.find().sort({ dayNumber: 1, blockIndex: 1 }).lean();
    if (!email) {
      return NextResponse.json({
        blocks: blocks.map((b: any) => ({ ...b, progress: null })),
        isGuest: true,
      });
    }

    const prog = await BankAdBlockProgress.find({ userEmail: email }).lean();
    const map = new Map(prog.map((p: any) => [p.blockId, p]));
    const merged = blocks.map((b: any) => ({ ...b, progress: map.get(String(b._id)) || null }));
    return NextResponse.json({ blocks: merged, isGuest: false });
  } catch (err) {
    console.error('[bank-ad/blocks GET]', err);
    return NextResponse.json({ error: 'রুটিন ব্লক লোড করতে সমস্যা হয়েছে' }, { status: 500 });
  }
}
