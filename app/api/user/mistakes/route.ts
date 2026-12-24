import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import MistakeVault from '../../../../lib/models/MistakeVault';
import TrackEvent from '../../../../lib/models/TrackEvent';
import { nextSm2 } from '../../../../lib/mistake-sm2';
import { recordUserActivityStreakAndXp } from '../../../../lib/userStreakXp';
import type { SM2Rating } from '../../../../lib/sm2';

const RATINGS: SM2Rating[] = ['again', 'hard', 'good', 'easy'];

const isDueNow = (m: any, now: Date) =>
  !m.isResolved && (!m.sm2?.dueDate || new Date(m.sm2.dueDate).getTime() <= now.getTime());

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = req.nextUrl;
    const userEmail = searchParams.get('user');
    const resolved = searchParams.get('resolved') === 'true';

    if (!userEmail) {
      return NextResponse.json({ error: 'user email is required' }, { status: 400 });
    }

    await connectDb();
    const now = new Date();

    const [items, unresolvedCount, resolvedCount, dueCount] = await Promise.all([
      MistakeVault.find({ userEmail, isResolved: resolved }).lean(),
      MistakeVault.countDocuments({ userEmail, isResolved: false }),
      MistakeVault.countDocuments({ userEmail, isResolved: true }),
      MistakeVault.countDocuments({
        userEmail,
        isResolved: false,
        $or: [
          { 'sm2.dueDate': { $lte: now } },
          { sm2: { $exists: false } },
          { 'sm2.dueDate': null },
        ],
      }),
    ]);

    // Due queue first (oldest due date first), then the rest by recency.
    const mistakes = (items as any[])
      .map((m) => ({ ...m, isDue: isDueNow(m, now) }))
      .sort((a, b) => {
        if (a.isDue !== b.isDue) return a.isDue ? -1 : 1;
        if (a.isDue) {
          const da = new Date(a.sm2?.dueDate || a.lastFailedAt).getTime();
          const dbb = new Date(b.sm2?.dueDate || b.lastFailedAt).getTime();
          return da - dbb;
        }
        return new Date(b.lastFailedAt).getTime() - new Date(a.lastFailedAt).getTime();
      });

    return NextResponse.json({ mistakes, unresolvedCount, resolvedCount, dueCount });
  } catch (error: any) {
    console.error('GET /api/user/mistakes error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { userEmail, wordOrTitle, correctMeaning, userFailedAnswer, exam, itemType = 'word' } = body;

    if (!userEmail || !wordOrTitle || !correctMeaning) {
      return NextResponse.json({ error: 'Missing required fields' }, { status: 400 });
    }

    await connectDb();
    const existing = await MistakeVault.findOne({
      userEmail,
      wordOrTitle: wordOrTitle.trim().toLowerCase(),
    });

    if (existing) {
      existing.failureCount += 1;
      existing.lastFailedAt = new Date();
      existing.isResolved = false;
      if (userFailedAnswer) existing.userFailedAnswer = userFailedAnswer;
      (existing as any).sm2 = nextSm2((existing as any).sm2, 'again');
      await existing.save();
      return NextResponse.json({ success: true, data: existing });
    }

    const created = await MistakeVault.create({
      userEmail,
      itemType,
      wordOrTitle: wordOrTitle.trim().toLowerCase(),
      correctMeaning,
      userFailedAnswer: userFailedAnswer || '',
      exam: exam || 'bcs',
      sm2: nextSm2(undefined, 'again'),
      failureCount: 1,
      lastFailedAt: new Date(),
      isResolved: false,
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: any) {
    console.error('POST /api/user/mistakes error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}

/**
 * PATCH /api/user/mistakes
 * { id, isResolved? }            -> manual resolve toggle
 * { id, rating: again|hard|good|easy } -> SM-2 review, sets the next due date
 */
export async function PATCH(req: NextRequest) {
  try {
    const body = await req.json();
    const { id, isResolved, rating } = body;

    if (!id) {
      return NextResponse.json({ error: 'id required' }, { status: 400 });
    }

    await connectDb();
    const item = await MistakeVault.findById(id);
    if (!item) {
      return NextResponse.json({ error: 'Not found' }, { status: 404 });
    }

    if (rating && RATINGS.includes(rating)) {
      (item as any).sm2 = nextSm2((item as any).sm2, rating);
      item.isResolved = false; // stays in the rotation with a new due date
    }
    if (isResolved !== undefined) {
      item.isResolved = Boolean(isResolved);
    }
    await item.save();

    if (rating && RATINGS.includes(rating) && item.userEmail) {
      await Promise.all([
        TrackEvent.create({
          name: 'mistake_review',
          path: '/mistakes',
          userEmail: item.userEmail.toLowerCase().trim(),
          meta: { rating, itemType: item.itemType },
        }).catch(() => {}),
        recordUserActivityStreakAndXp({
          userEmail: item.userEmail,
          xpEarned: 5,
        }).catch(() => {}),
      ]);
    }

    return NextResponse.json({ success: true, data: item });
  } catch (error: any) {
    console.error('PATCH /api/user/mistakes error:', error);
    return NextResponse.json({ error: error.message || 'Server error' }, { status: 500 });
  }
}
