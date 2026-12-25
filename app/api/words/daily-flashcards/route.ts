import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '@/lib/db';
import VocabWord from '@/lib/models/VocabWord';
import Word from '@/lib/models/Word';
import UserVocabCard from '@/lib/models/UserVocabCard';
import UserProfile from '@/lib/models/UserProfile';
import UserProgress from '@/lib/models/UserProgress';
import { getRequestUserEmail } from '@/lib/request-user';
import { todayDhaka } from '@/lib/date-dhaka';
import { seededSort } from '@/lib/seeded';
import { nextSm2 } from '@/lib/mistake-sm2';
import { recordUserActivityStreakAndXp } from '@/lib/userStreakXp';

export const dynamic = 'force-dynamic';

const DAILY_LIMIT = 10;

function normalizeCard(doc: any, progress?: any) {
  return {
    wordId: String(doc._id),
    word: String(doc.word || ''),
    partOfSpeech: String(doc.partOfSpeech || ''),
    meaningBn: String(doc.meaningBn || doc.bangla || ''),
    meaningEn: String(doc.meaningEn || doc.meaning || ''),
    mnemonic: String(doc.mnemonic || ''),
    exampleSentence: String(doc.exampleSentence || doc.example || ''),
    synonyms: Array.isArray(doc.synonyms) ? doc.synonyms.slice(0, 4) : [],
    antonyms: Array.isArray(doc.antonyms) ? doc.antonyms.slice(0, 4) : [],
    examLabel: Array.isArray(doc.examHistory) && doc.examHistory[0]?.exam
      ? `${doc.examHistory[0].exam}${doc.examHistory[0].year ? ` ${doc.examHistory[0].year}` : ''}`
      : doc.exam
        ? String(doc.exam)
        : '',
    repetitions: progress?.sm2?.repetitions || 0,
    intervalDays: progress?.sm2?.interval || 0,
    reviewedToday: Boolean(progress?.lastReviewedDate === todayDhaka()),
  };
}

export async function GET(req: NextRequest) {
  try {
    await connectDb();
    const email = await getRequestUserEmail(req);
    const dateStr = todayDhaka();
    const now = new Date();

    let vocabPool = (await VocabWord.find({}).limit(400).lean()) as any[];
    if (vocabPool.length < DAILY_LIMIT) {
      const wordFallback = (await Word.find({ status: 'approved' })
        .sort({ frequencyCount: -1 })
        .limit(100)
        .lean()) as any[];
      vocabPool = [...vocabPool, ...wordFallback];
    }

    if (!email) {
      const picked = seededSort(vocabPool, `vocab-daily:${dateStr}`, (w) => String(w._id)).slice(
        0,
        DAILY_LIMIT
      );
      return NextResponse.json({
        success: true,
        guest: true,
        date: dateStr,
        cards: picked.map((d) => normalizeCard(d)),
        reviewedTodayCount: 0,
        streak: null,
      });
    }

    const [dueCards, allUserCards, profile, progress] = await Promise.all([
      UserVocabCard.find({ userEmail: email, 'sm2.dueDate': { $lte: now } })
        .sort({ 'sm2.dueDate': 1 })
        .limit(DAILY_LIMIT)
        .lean(),
      UserVocabCard.find({ userEmail: email }).lean(),
      UserProfile.findOne({ email }).select('streakCount').lean(),
      UserProgress.findOne({ userEmail: email }).select('streak').lean(),
    ]);

    const userCardById = new Map((allUserCards as any[]).map((c) => [c.wordId, c]));
    const reviewedTodayCount = (allUserCards as any[]).filter(
      (c) => c.lastReviewedDate === dateStr
    ).length;

    const vocabById = new Map(vocabPool.map((v) => [String(v._id), v]));
    const selectedDocs: any[] = [];
    const selectedIds = new Set<string>();

    // 1. Due cards first
    for (const dc of dueCards as any[]) {
      const doc = vocabById.get(dc.wordId);
      if (doc && !selectedIds.has(String(doc._id))) {
        selectedDocs.push(doc);
        selectedIds.add(String(doc._id));
      }
    }

    // 2. Fill remaining up to 10 from unseen / deterministic daily set
    if (selectedDocs.length < DAILY_LIMIT) {
      const sortedPool = seededSort(vocabPool, `vocab-daily:${dateStr}`, (w) => String(w._id));
      // Prefer unseen words first
      for (const doc of sortedPool) {
        if (selectedDocs.length >= DAILY_LIMIT) break;
        const id = String(doc._id);
        if (!selectedIds.has(id) && !userCardById.has(id)) {
          selectedDocs.push(doc);
          selectedIds.add(id);
        }
      }
      // If user has seen all words, fill remaining from daily pool
      for (const doc of sortedPool) {
        if (selectedDocs.length >= DAILY_LIMIT) break;
        const id = String(doc._id);
        if (!selectedIds.has(id)) {
          selectedDocs.push(doc);
          selectedIds.add(id);
        }
      }
    }

    const streak = Math.max((progress as any)?.streak || 0, (profile as any)?.streakCount || 0);

    return NextResponse.json({
      success: true,
      guest: false,
      date: dateStr,
      cards: selectedDocs.map((d) => normalizeCard(d, userCardById.get(String(d._id)))),
      reviewedTodayCount,
      streak,
    });
  } catch (err: any) {
    console.error('GET /api/words/daily-flashcards error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json(
        {
          success: false,
          requireAuth: true,
          error: 'আপনার রিভিশন সূচি ও স্ট্রিক সেভ রাখতে লগইন করুন',
        },
        { status: 401 }
      );
    }

    await connectDb();
    const body = await req.json().catch(() => ({}));
    const wordId = String(body.wordId || '').trim();
    const word = String(body.word || '').trim().toLowerCase();
    const known = Boolean(body.known);

    if (!wordId || !word) {
      return NextResponse.json({ success: false, error: 'wordId and word required' }, { status: 400 });
    }

    const dateStr = todayDhaka();
    const existing = await UserVocabCard.findOne({ userEmail: email, wordId }).lean();
    const rating = known ? 'good' : 'again';
    const nextSchedule = nextSm2((existing as any)?.sm2, rating);

    await UserVocabCard.findOneAndUpdate(
      { userEmail: email, wordId },
      {
        $set: {
          word,
          sm2: nextSchedule,
          lastReviewedDate: dateStr,
        },
        $inc: known ? { knownCount: 1 } : { unknownCount: 1 },
      },
      { upsert: true, new: true }
    );

    const [streakRes, reviewedTodayCount] = await Promise.all([
      recordUserActivityStreakAndXp({
        userEmail: email,
        xpEarned: known ? 5 : 2,
        dateStr,
      }).catch(() => null),
      UserVocabCard.countDocuments({ userEmail: email, lastReviewedDate: dateStr }),
    ]);

    return NextResponse.json({
      success: true,
      known,
      nextIntervalDays: nextSchedule.interval,
      repetitions: nextSchedule.repetitions,
      streak: streakRes?.streak ?? null,
      reviewedTodayCount,
    });
  } catch (err: any) {
    console.error('POST /api/words/daily-flashcards error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}
