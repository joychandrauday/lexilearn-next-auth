import { NextRequest, NextResponse } from 'next/server';
import mongoose from 'mongoose';
import { connectDb } from '@/lib/db';
import MistakeVault from '@/lib/models/MistakeVault';
import QuestionBankItem from '@/lib/models/QuestionBank';
import TrackEvent from '@/lib/models/TrackEvent';
import { getRequestUserEmail } from '@/lib/request-user';
import { nextSm2 } from '@/lib/mistake-sm2';
import { recordAttempt } from '@/lib/attempts';
import { recordUserActivityStreakAndXp } from '@/lib/userStreakXp';
import { seededShuffle } from '@/lib/prepare/test-generator';
import { getTopicLabelBn } from '@/lib/question-bank-taxonomy';
import { todayDhaka } from '@/lib/date-dhaka';

export const dynamic = 'force-dynamic';

function buildDueFilter(userEmail: string, now: Date) {
  return {
    userEmail,
    isResolved: false,
    $or: [
      { 'sm2.dueDate': { $lte: now } },
      { sm2: { $exists: false } },
      { 'sm2.dueDate': null },
    ],
  };
}

/**
 * GET /api/mistakes/due
 * Returns due MistakeVault items enriched with a re-test question (repeatGroupId variant
 * when available, or shuffled options from the original question).
 */
export async function GET(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json(
        {
          success: true,
          guest: true,
          dueCount: 0,
          items: [],
          message: 'আপনার ভুলের রিভিশন তালিকা দেখতে লগইন করুন।',
        },
        { status: 200 }
      );
    }

    await connectDb();
    const now = new Date();
    const filter = buildDueFilter(email, now);

    const [dueCount, dueItems] = await Promise.all([
      MistakeVault.countDocuments(filter),
      MistakeVault.find(filter)
        .sort({ 'sm2.dueDate': 1, lastFailedAt: 1 })
        .limit(20)
        .lean(),
    ]);

    const sourceIds = (dueItems as any[])
      .map((m) => m.questionSourceId)
      .filter(Boolean);

    const bankDocs =
      sourceIds.length > 0
        ? ((await QuestionBankItem.find({ sourceId: { $in: sourceIds } }).lean()) as any[])
        : [];
    const bankBySourceId = new Map(bankDocs.map((d) => [d.sourceId, d]));

    const repeatGroupIds = [
      ...new Set(bankDocs.map((d) => d.repeatGroupId).filter(Boolean)),
    ];
    const variantPool =
      repeatGroupIds.length > 0
        ? ((await QuestionBankItem.find({
            repeatGroupId: { $in: repeatGroupIds },
            isPublished: true,
            cancelled: { $ne: true },
            stale: { $ne: true },
            'options.3': { $exists: true },
            answerIndex: { $gte: 0 },
          }).lean()) as any[])
        : [];

    const variantsByGroup = new Map<string, any[]>();
    for (const v of variantPool) {
      const list = variantsByGroup.get(v.repeatGroupId) || [];
      list.push(v);
      variantsByGroup.set(v.repeatGroupId, list);
    }

    // Fallback distractor pool for word/baghdhara/legacy items without QuestionBankItem
    const allMeanings = (dueItems as any[])
      .map((m) => String(m.correctMeaning || '').trim())
      .filter(Boolean);

    const dayKey = todayDhaka(now);
    const items = (dueItems as any[]).map((m) => {
      const orig = m.questionSourceId ? bankBySourceId.get(m.questionSourceId) : null;
      let chosenDoc = orig;
      let variantUsed = false;

      if (orig?.repeatGroupId) {
        const group = (variantsByGroup.get(orig.repeatGroupId) || []).filter(
          (v) => v.sourceId !== orig.sourceId
        );
        if (group.length > 0) {
          const picked = seededShuffle(group, `${dayKey}:${String(m._id)}`, (x) => x.sourceId)[0];
          if (picked) {
            chosenDoc = picked;
            variantUsed = true;
          }
        }
      }

      if (chosenDoc && Array.isArray(chosenDoc.options) && chosenDoc.options.length >= 2) {
        const shuffledOpts = seededShuffle(
          chosenDoc.options as string[],
          `${dayKey}:${String(m._id)}:opts`,
          (opt) => opt
        );
        return {
          mistakeId: String(m._id),
          itemType: m.itemType,
          question: chosenDoc.question,
          options: shuffledOpts,
          variantSourceId: chosenDoc.sourceId,
          variantUsed,
          topicLabelBn:
            chosenDoc.topicLabelBn ||
            getTopicLabelBn(chosenDoc.topicCanonical || chosenDoc.topic || m.topic),
          intervalDays: m.sm2?.interval || 0,
          repetitions: m.sm2?.repetitions || 0,
          failureCount: m.failureCount || 1,
        };
      }

      // Fallback distractors if other meanings exist
      const distractorPool = [...new Set(allMeanings.filter((ans) => ans !== m.correctMeaning))];
      const options =
        distractorPool.length >= 3
          ? seededShuffle(
              [m.correctMeaning, ...distractorPool.slice(0, 3)],
              `${dayKey}:${String(m._id)}:fallback`,
              (o) => o
            )
          : [];

      return {
        mistakeId: String(m._id),
        itemType: m.itemType,
        question: m.wordOrTitle,
        options,
        variantSourceId: null,
        variantUsed: false,
        topicLabelBn: getTopicLabelBn(m.topic),
        intervalDays: m.sm2?.interval || 0,
        repetitions: m.sm2?.repetitions || 0,
        failureCount: m.failureCount || 1,
      };
    });

    return NextResponse.json({
      success: true,
      guest: false,
      dueCount,
      items,
    });
  } catch (err: any) {
    console.error('GET /api/mistakes/due error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}

/**
 * POST /api/mistakes/due
 * Checks the user's re-test answer for a due mistake.
 * Correct -> advances interval (1 -> 3 -> 7 -> 14d).
 * Wrong -> resets interval (repetitions=0, interval=1d).
 */
export async function POST(req: NextRequest) {
  try {
    const email = await getRequestUserEmail(req);
    if (!email) {
      return NextResponse.json(
        { success: false, error: 'লগইন প্রয়োজন' },
        { status: 401 }
      );
    }

    await connectDb();
    const body = await req.json().catch(() => ({}));
    const mistakeId = String(body.mistakeId || '').trim();
    if (!mongoose.isValidObjectId(mistakeId)) {
      return NextResponse.json({ success: false, error: 'অবৈধ আইডি' }, { status: 400 });
    }

    const item = await MistakeVault.findOne({ _id: mistakeId, userEmail: email });
    if (!item) {
      return NextResponse.json({ success: false, error: 'ভুল আইটেম পাওয়া যায়নি' }, { status: 404 });
    }

    const variantSourceId = body.variantSourceId ? String(body.variantSourceId) : item.questionSourceId;
    const selectedOption = body.selectedOption !== undefined ? String(body.selectedOption) : null;
    const bankDoc: any = variantSourceId
      ? await QuestionBankItem.findOne({ sourceId: variantSourceId }).lean()
      : null;

    let isCorrect = false;
    let correctAnswer = item.correctMeaning;
    let explanationBn = item.notes || '';

    if (bankDoc) {
      const rightOpt =
        bankDoc.answerIndex >= 0 && bankDoc.options?.[bankDoc.answerIndex]
          ? bankDoc.options[bankDoc.answerIndex]
          : bankDoc.correctAnswer;
      correctAnswer = rightOpt;
      explanationBn = bankDoc.explanationBn || bankDoc.explanation || explanationBn;
      isCorrect = selectedOption !== null && selectedOption === rightOpt;
    } else if (selectedOption !== null) {
      isCorrect = selectedOption === item.correctMeaning;
    } else if (typeof body.selfPassed === 'boolean') {
      isCorrect = body.selfPassed;
    }

    const rating = isCorrect ? 'good' : 'again';
    const nextSchedule = nextSm2((item as any).sm2, rating);
    (item as any).sm2 = nextSchedule;
    item.isResolved = false;
    if (!isCorrect) {
      item.failureCount = (item.failureCount || 0) + 1;
      item.lastFailedAt = new Date();
      if (selectedOption) item.userFailedAnswer = selectedOption;
    }
    await item.save();

    await Promise.all([
      recordAttempt({
        email,
        source: 'mistake-review',
        questionSourceId: variantSourceId || item.questionSourceId || '',
        subject: item.subject || bankDoc?.subjectCanonical || '',
        topic: item.topic || bankDoc?.topicCanonical || '',
        isCorrect,
      }),
      TrackEvent.create({
        name: 'mistake_review',
        path: '/mistakes/review',
        userEmail: email,
        meta: { rating, isCorrect, interval: nextSchedule.interval },
      }).catch(() => {}),
      recordUserActivityStreakAndXp({
        userEmail: email,
        xpEarned: isCorrect ? 10 : 3,
      }).catch(() => {}),
    ]);

    return NextResponse.json({
      success: true,
      isCorrect,
      correctAnswer,
      explanationBn,
      nextIntervalDays: nextSchedule.interval,
      nextDueDate: nextSchedule.dueDate.toISOString(),
      repetitions: nextSchedule.repetitions,
    });
  } catch (err: any) {
    console.error('POST /api/mistakes/due error:', err);
    return NextResponse.json(
      { success: false, error: err?.message || 'Server error' },
      { status: 500 }
    );
  }
}
