import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import TestAttempt from '../../../../lib/models/TestAttempt';
import { ensureTestSet, getSetQuestionDocs } from '../../../../lib/prepare/test-sets';
import { scoreAttempt, overtimeSeconds } from '../../../../lib/prepare/scoring';
import { getPrepareSubject, getPrepareTopic, topicDisplayLabel, subjectKeyForCanonical, topicKeyForBankRow } from '../../../../lib/prepare/taxonomy';
import { getRequestUserEmail } from '../../../../lib/request-user';
import { recordAttempts } from '../../../../lib/attempts';
import { addMistakeToVault } from '../../../../lib/mistakes';

export const dynamic = 'force-dynamic';

/**
 * POST /api/tests/submit
 * { setSlug, answers: [{sourceId, selectedIndex}], timeSeconds, guestId? }
 *
 * Identity comes from the session server-side (never the body).
 * Scoring is fully server-side against the stored set's questions.
 */
export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const setSlug = String(body.setSlug || '');
    const answersRaw = Array.isArray(body.answers) ? body.answers : [];
    const timeSeconds = Math.max(0, Math.floor(Number(body.timeSeconds) || 0));
    const guestId = body.guestId ? String(body.guestId) : null;
    if (!setSlug) {
      return NextResponse.json({ success: false, error: 'setSlug দরকার' }, { status: 400 });
    }

    const set: any = (await ensureTestSet(setSlug))?.toObject?.() || null;
    if (!set) {
      return NextResponse.json({ success: false, error: 'টেস্ট সেটটি পাওয়া যায়নি' }, { status: 404 });
    }

    const docs = await getSetQuestionDocs(set.questionIds);
    const docById = new Map((docs as any[]).map((d) => [d.sourceId, d]));

    const answersMap = new Map<string, number>();
    for (const a of answersRaw) {
      if (a?.sourceId && Number.isInteger(a.selectedIndex)) answersMap.set(String(a.sourceId), a.selectedIndex);
    }

    let correct = 0;
    let wrong = 0;
    let blank = 0;
    const answers: Array<{ sourceId: string; selectedIndex: number }> = [];
    const sectionMap = new Map<string, { labelBn: string; correct: number; wrong: number; blank: number; net: number }>();
    const review: any[] = [];

    for (const sourceId of set.questionIds as string[]) {
      const doc = docById.get(sourceId);
      if (!doc) continue;
      const selectedIndex = answersMap.has(sourceId) ? answersMap.get(sourceId)! : -1;
      answers.push({ sourceId, selectedIndex });

      const subjectKey = subjectKeyForCanonical(doc.subjectCanonical) || 'general';
      const topicKey = topicKeyForBankRow(doc.subjectCanonical, doc.topicCanonical);
      const labelBn = getPrepareSubject(subjectKey)?.labelBn || doc.subjectLabelBn || '';

      let isCorrect: boolean | null = null;
      if (selectedIndex < 0) blank += 1;
      else if (doc.answerIndex >= 0 ? selectedIndex === doc.answerIndex : doc.options[selectedIndex] === doc.correctAnswer) {
        correct += 1;
        isCorrect = true;
      } else {
        wrong += 1;
        isCorrect = false;
      }

      if (!sectionMap.has(subjectKey)) {
        sectionMap.set(subjectKey, { labelBn, correct: 0, wrong: 0, blank: 0, net: 0 });
      }
      const sec = sectionMap.get(subjectKey)!;
      if (isCorrect === true) sec.correct += 1;
      else if (isCorrect === false) sec.wrong += 1;
      else sec.blank += 1;

      review.push({
        sourceId,
        question: doc.question,
        options: doc.options,
        selectedIndex,
        isCorrect,
        correctAnswer: doc.correctAnswer,
        correctIndex: doc.answerIndex >= 0 ? doc.answerIndex : doc.options.indexOf(doc.correctAnswer),
        explanationBn: doc.explanationBn || doc.explanation || '',
        subjectKey,
        subjectLabelBn: labelBn,
        topicKey,
        topicLabelBn: topicKey ? topicDisplayLabel(getPrepareTopic(topicKey), doc.topicLabelBn || '') : doc.topicLabelBn || '',
        isPractice: Boolean(doc.isPractice),
        exam: doc.isPractice ? null : doc.exam,
        year: doc.isPractice ? null : doc.year,
        examTags: doc.isPractice ? [] : doc.examTags || [],
      });
    }

    const scored = scoreAttempt({
      total: set.questionIds.length,
      correct,
      wrong,
      blank,
      negativeMark: set.negativeMark,
    });

    const sectionStats = [...sectionMap.entries()].map(([subjectKey, s]) => ({
      subjectKey,
      labelBn: s.labelBn,
      correct: s.correct,
      wrong: s.wrong,
      blank: s.blank,
      netScore: Math.round((s.correct - s.wrong * set.negativeMark) * 100) / 100,
    }));

    const email = await getRequestUserEmail(req);
    const attempt = await TestAttempt.create({
      userEmail: email || null,
      guestId: email ? null : guestId,
      setSlug: set.slug,
      level: set.level,
      answers,
      correct: scored.correct,
      wrong: scored.wrong,
      blank: scored.blank,
      netScore: scored.netScore,
      negativeMark: set.negativeMark,
      timeSeconds,
      overtimeSeconds: overtimeSeconds(timeSeconds, set.durationMinutes),
      sectionStats,
      completedAt: new Date(),
    });

    // Instant-feedback mode already recorded each answer via /api/tests/check;
    // don't record the same answers twice into mastery/mistakes.
    if (email && !body.instant) {
      const answered = review.filter((r) => r.selectedIndex >= 0);
      await recordAttempts(
        email,
        'prepare-test',
        answered.map((r) => {
          const doc = docById.get(r.sourceId);
          return {
            questionSourceId: r.sourceId,
            subject: doc?.subjectCanonical || '',
            topic: doc?.topicCanonical || '',
            isCorrect: Boolean(r.isCorrect),
          };
        })
      );
      for (const r of review.filter((x) => x.isCorrect === false)) {
        const doc = docById.get(r.sourceId);
        await addMistakeToVault({
          email,
          question: r.question,
          correctMeaning: `${r.correctAnswer}${r.explanationBn ? ` — ${r.explanationBn}` : ''}`,
          userFailedAnswer: r.options[r.selectedIndex] || '',
          exam: doc?.category || set.categorySlug,
          itemType: 'mcq',
          questionSourceId: r.sourceId,
          subject: doc?.subjectCanonical || '',
          topic: doc?.topicCanonical || '',
        }).catch(() => {});
      }
    }

    return NextResponse.json({
      success: true,
      attemptId: String(attempt._id),
      isGuest: !email,
      result: {
        correct: scored.correct,
        wrong: scored.wrong,
        blank: scored.blank,
        netScore: scored.netScore,
        negativeMark: set.negativeMark,
        timeSeconds,
        overtimeSeconds: overtimeSeconds(timeSeconds, set.durationMinutes),
        durationMinutes: set.durationMinutes,
        total: set.questionIds.length,
        sectionStats,
        review,
        set: {
          slug: set.slug,
          level: set.level,
          titleBn: set.titleBn,
          categorySlug: set.categorySlug,
          subjectKey: set.subjectKey,
          topicKey: set.topicKey,
        },
      },
    });
  } catch (err: any) {
    console.error('POST /api/tests/submit error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}
