import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import TestSet from '../../../../lib/models/TestSet';
import { ensureTestSet, getSetQuestionDocs } from '../../../../lib/prepare/test-sets';
import { getPrepareSubject, getPrepareTopic, topicDisplayLabel, subjectKeyForCanonical, topicKeyForBankRow } from '../../../../lib/prepare/taxonomy';
import { getSeedBlueprint, getTrack } from '../../../../lib/prepare/blueprints';

export const dynamic = 'force-dynamic';

/**
 * GET /api/tests/[setId]
 * Returns set meta + practice questions with NO answers/explanations
 * (answers are checked server-side on submit / instant-check).
 * Lazily generates the deterministic set on first open.
 */
export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ setId: string }> }
) {
  try {
    await connectDb();
    const { setId } = await params;
    let set: any = await TestSet.findOne({ slug: setId }).lean();
    if (!set) set = (await ensureTestSet(setId))?.toObject?.() || null;
    if (!set) {
      return NextResponse.json(
        { success: false, error: 'এই টেস্ট সেটটি এখনো তৈরি করা যায়নি — এই টপিক/বিষয়ে পর্যাপ্ত প্রকাশযোগ্য প্রশ্ন নেই।' },
        { status: 404 }
      );
    }

    const docs = await getSetQuestionDocs(set.questionIds);
    const track = getTrack(set.trackSlug);
    const blueprint = set.trackSlug ? getSeedBlueprint(set.trackSlug) : null;

    const questions = (docs as any[]).map((d) => {
      const subjectKey = subjectKeyForCanonical(d.subjectCanonical);
      const topicKey = topicKeyForBankRow(d.subjectCanonical, d.topicCanonical);
      return {
        sourceId: d.sourceId,
        question: d.question,
        options: d.options,
        subjectKey,
        subjectLabelBn: subjectKey ? getPrepareSubject(subjectKey)?.labelBn || d.subjectLabelBn : d.subjectLabelBn,
        topicKey,
        topicLabelBn: topicKey ? topicDisplayLabel(getPrepareTopic(topicKey), d.topicLabelBn) : d.topicLabelBn,
        isPractice: Boolean(d.isPractice),
        repeatCount: d.repeatGroupId && Array.isArray(d.examTags) && d.examTags.length > 0 ? d.examTags.length : d.repeatCount || 1,
      };
    });

    return NextResponse.json({
      success: true,
      set: {
        slug: set.slug,
        level: set.level,
        titleBn: set.titleBn,
        categorySlug: set.categorySlug,
        trackSlug: set.trackSlug,
        trackLabelBn: track?.labelBn || '',
        subjectKey: set.subjectKey,
        topicKey: set.topicKey,
        durationMinutes: set.durationMinutes,
        negativeMark: set.negativeMark,
        totalQuestions: questions.length,
        blueprintVersion: set.blueprintVersion,
        blueprint: blueprint
          ? {
              totalMarks: blueprint.totalMarks,
              totalQuestions: blueprint.totalQuestions,
              durationMinutes: blueprint.durationMinutes,
              negativeMark: blueprint.negativeMark,
            }
          : null,
      },
      questions,
    });
  } catch (err: any) {
    console.error('GET /api/tests/[setId] error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}
