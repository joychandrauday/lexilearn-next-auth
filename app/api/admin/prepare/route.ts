import { NextRequest, NextResponse } from 'next/server';
import { connectDb } from '../../../../lib/db';
import TopicNote from '../../../../lib/models/TopicNote';
import QuestionBankItem from '../../../../lib/models/QuestionBank';
import CategoryTopic from '../../../../lib/models/CategoryTopic';
import { guardEditorial } from '../../../../lib/prepare/editorial-guard';
import {
  validatePracticeInput,
  validateNoteForStatus,
  validatePracticeForPublish,
} from '../../../../lib/prepare/editorial';
import {
  bankCategoryForPrepareSlug,
  getPrepareSubject,
  getPrepareTopic,
  topicKeyForBankRow,
} from '../../../../lib/prepare/taxonomy';
import { subjectKeyForCanonical } from '../../../../lib/prepare/taxonomy';
import { mapToSiteSubject } from '../../../../lib/question-bank-taxonomy';
import { publishableFilter } from '../../../../lib/prepare/queries';
import { getRequestUserEmail } from '../../../../lib/request-user';

const UNREVIEWED_LOW = {
  $or: [{ confidenceReviewedAt: null }, { confidenceReviewedAt: { $exists: false } }],
};

export const dynamic = 'force-dynamic';

const toStrList = (v: any): string[] =>
  Array.isArray(v)
    ? v.map((x) => String(x).trim()).filter(Boolean)
    : String(v || '').split('\n').map((x) => x.trim()).filter(Boolean);

/**
 * GET modes:
 *  ?mode=topics                      global frequency ranking + note status
 *  ?mode=note&topicKey=&categorySlug=  one note (or null)
 *  ?mode=practice&reviewStatus=draft   practice queue
 *  ?mode=missing-explanations&topicKey= PY questions in topic without explanation
 *  ?mode=low-confidence&topicKey=    low-confidence tagged questions in topic
 *
 * POST actions (body.action): save-note | create-practice | review-practice |
 *  publish-practice | unpublish-practice | reject-practice | set-explanation |
 *  mark-confidence-reviewed
 */
export async function GET(req: NextRequest) {
  const blocked = await guardEditorial();
  if (blocked) return blocked;
  try {
    await connectDb();
    const { searchParams } = new URL(req.url);
    const mode = searchParams.get('mode') || 'topics';

    if (mode === 'topics') {
      let agg = await CategoryTopic.aggregate([
        { $group: { _id: '$topicKey', score: { $sum: '$frequencyScore' }, questions: { $sum: '$questionCount' } } },
        { $sort: { score: -1 } },
        { $limit: 80 },
      ]);
      // CategoryTopic can be empty on a fresh deployment. Never show an empty
      // editor because of that: derive the ranking from the question bank itself.
      let source: 'category-topic' | 'question-bank' = 'category-topic';
      if (!agg.length) {
        source = 'question-bank';
        const byTopic = await QuestionBankItem.aggregate([
          {
            $match: {
              subjectCanonical: { $nin: [null, ''] },
              topicCanonical: { $nin: [null, ''] },
            },
          },
          {
            $group: {
              _id: { subjectCanonical: '$subjectCanonical', topicCanonical: '$topicCanonical' },
              questions: { $sum: 1 },
            },
          },
          { $sort: { questions: -1 } },
          { $limit: 400 },
        ]);
        const totals = new Map<string, { score: number; questions: number }>();
        for (const row of byTopic as any[]) {
          const tk = topicKeyForBankRow(row._id.subjectCanonical, row._id.topicCanonical);
          if (!tk) continue;
          const cur = totals.get(tk) || { score: 0, questions: 0 };
          cur.questions += row.questions;
          cur.score += row.questions;
          totals.set(tk, cur);
        }
        agg = [...totals.entries()]
          .map(([topicKey, v]) => ({ _id: topicKey, ...v }))
          .sort((a, b) => b.score - a.score)
          .slice(0, 80);
      }
      const lowAgg = await QuestionBankItem.aggregate([
        { $match: { confidence: 'low' } },
        {
          $group: {
            _id: { subjectCanonical: '$subjectCanonical', topicCanonical: '$topicCanonical' },
            total: { $sum: 1 },
            reviewed: { $sum: { $cond: [{ $eq: [{ $type: '$confidenceReviewedAt' }, 'date'] }, 1, 0] } },
          },
        },
      ]);
      const lowByTopic = new Map<string, { total: number; reviewed: number }>();
      for (const r of lowAgg as any[]) {
        const tk = topicKeyForBankRow(r._id.subjectCanonical, r._id.topicCanonical);
        if (!tk) continue;
        const cur = lowByTopic.get(tk) || { total: 0, reviewed: 0 };
        cur.total += r.total;
        cur.reviewed += r.reviewed;
        lowByTopic.set(tk, cur);
      }
      const notes = await TopicNote.find({}, { topicKey: 1, categorySlug: 1, status: 1 }).lean();
      const noteByKey = new Map<string, any>();
      for (const n of notes as any[]) {
        const cur = noteByKey.get(n.topicKey);
        if (!cur || (n.status === 'published' && cur.status !== 'published')) noteByKey.set(n.topicKey, n);
      }
      const topics = (agg as any[]).map((a) => {
        const topic = getPrepareTopic(a._id);
        const note = noteByKey.get(a._id);
        return {
          topicKey: a._id,
          labelBn: topic?.labelBn || a._id,
          subjectKey: topic?.subjectKey || '',
          subjectLabelBn: topic ? getPrepareSubject(topic.subjectKey)?.labelBn || '' : '',
          score: Math.round(a.score * 100) / 100,
          questions: a.questions,
          noteStatus: note?.status || 'none',
          noteCategorySlug: note?.categorySlug ?? null,
          lowConfidenceCount: Math.max(0, (lowByTopic.get(a._id)?.total || 0) - (lowByTopic.get(a._id)?.reviewed || 0)),
          lowConfidenceReviewedCount: lowByTopic.get(a._id)?.reviewed || 0,
        };
      });
      return NextResponse.json({ success: true, source, topics });
    }

    if (mode === 'note') {
      const topicKey = searchParams.get('topicKey') || '';
      const categorySlug = searchParams.get('categorySlug') || '';
      // Older rows may store '' instead of null for the shared variant.
      const categoryFilter = categorySlug ? categorySlug : { $in: [null, ''] };
      const note = await TopicNote.findOne({ topicKey, categorySlug: categoryFilter })
        .sort({ updatedAt: -1 })
        .lean();
      return NextResponse.json({ success: true, note });
    }

    if (mode === 'practice') {
      const reviewStatus = searchParams.get('reviewStatus') || 'draft';
      const items = await QuestionBankItem.find({ isPractice: true, reviewStatus })
        .sort({ createdAt: -1 })
        .limit(60)
        .lean();
      return NextResponse.json({
        success: true,
        items: (items as any[]).map((d) => ({
          sourceId: d.sourceId,
          question: d.question,
          options: d.options,
          correctIndex: d.answerIndex,
          explanationBn: d.explanationBn || d.explanation || '',
          subjectKey: subjectKeyForCanonical(d.subjectCanonical),
          topicKey: topicKeyForBankRow(d.subjectCanonical, d.topicCanonical),
          topicLabelBn: d.topicLabelBn || d.topic || '',
          difficulty: d.difficulty,
          reviewStatus: d.reviewStatus,
          createdAt: d.createdAt,
        })),
      });
    }

    if (mode === 'missing-explanations') {
      const topicKey = searchParams.get('topicKey') || '';
      const topic = getPrepareTopic(topicKey);
      if (!topic) return NextResponse.json({ success: false, error: 'টপিকটি ঠিক নয়' }, { status: 400 });
      const subject = getPrepareSubject(topic.subjectKey);
      const items = await QuestionBankItem.find(
        publishableFilter({
          subjectCanonical: subject?.canonical,
          topicCanonical: topic.canonical,
          $or: [{ explanationBn: { $in: [null, ''] } }, { explanationBn: { $exists: false } }],
        })
      )
        .sort({ repeatCount: -1, sourceId: 1 })
        .limit(30)
        .lean();
      const missing = (items as any[]).filter((d) => !(d.explanationBn || d.explanation));
      return NextResponse.json({
        success: true,
        items: missing.map((d) => ({
          sourceId: d.sourceId,
          question: d.question,
          exam: d.exam,
          year: d.year,
          examTags: d.examTags || [],
        })),
      });
    }

    if (mode === 'low-confidence') {
      const topicKey = searchParams.get('topicKey') || '';
      const topic = getPrepareTopic(topicKey);
      if (!topic) return NextResponse.json({ success: false, error: 'টপিকটি ঠিক নয়' }, { status: 400 });
      const subject = getPrepareSubject(topic.subjectKey);
      const base = { subjectCanonical: subject?.canonical, topicCanonical: topic.canonical, confidence: 'low' };
      const [totalLow, reviewedLow, items] = await Promise.all([
        QuestionBankItem.countDocuments(base),
        QuestionBankItem.countDocuments({ ...base, confidenceReviewedAt: { $type: 'date' } }),
        QuestionBankItem.find(base).sort({ sourceId: 1 }).limit(80).lean(),
      ]);
      return NextResponse.json({
        success: true,
        totalLow,
        reviewedLow,
        unreviewedLow: Math.max(0, totalLow - reviewedLow),
        items: (items as any[]).map((d) => ({
          sourceId: d.sourceId,
          question: d.question,
          options: d.options,
          exam: d.exam,
          year: d.year,
          category: d.category,
          reviewed: Boolean(d.confidenceReviewedAt),
          confidenceReviewedBy: d.confidenceReviewedBy || '',
        })),
      });
    }

    return NextResponse.json({ success: false, error: 'Unknown mode' }, { status: 400 });
  } catch (err: any) {
    console.error('GET /api/admin/prepare error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const blocked = await guardEditorial();
  if (blocked) return blocked;
  try {
    await connectDb();
    const body = await req.json().catch(() => ({}));
    const action = String(body.action || '');

    if (action === 'save-note') {
      const topicKey = String(body.topicKey || '');
      const topic = getPrepareTopic(topicKey);
      if (!topic) return NextResponse.json({ success: false, error: 'টপিকটি পাওয়া যায়নি' }, { status: 404 });
      const categorySlug = body.categorySlug ? String(body.categorySlug) : null;
      const status = String(body.status || 'draft');
      const noteBn = String(body.noteBn || '');
      const tricks = toStrList(body.tricks);
      const traps = toStrList(body.traps);
      const linkedResources = (Array.isArray(body.linkedResources) ? body.linkedResources : [])
        .map((r: any) => ({ labelBn: String(r.labelBn || '').trim(), url: String(r.url || '').trim() }))
        .filter((r: any) => r.labelBn && r.url);
      const subject = getPrepareSubject(topic.subjectKey);
      const existingNote: any = await TopicNote.findOne({
        topicKey,
        categorySlug: categorySlug ?? { $in: [null, ''] },
      }).sort({ updatedAt: -1 });

      // Never silently blank/unpublish/overwrite a published note.
      if (existingNote?.status === 'published') {
        if (!noteBn.trim()) {
          return NextResponse.json(
            { success: false, error: 'প্রকাশিত নোটের লেখা খালি করে সেভ করা যাবে না — আগে নোটটি অপ্রকাশিত করুন' },
            { status: 400 }
          );
        }
        if (noteBn.trim() !== String(existingNote.noteBn || '').trim() && !body.confirmOverwrite) {
          return NextResponse.json(
            { success: false, error: 'প্রকাশিত নোটের লেখা বদলাচ্ছে — নিশ্চিত করে আবার সেভ করুন (confirmOverwrite)' },
            { status: 409 }
          );
        }
        if (status === 'draft' && !body.confirmUnpublish) {
          return NextResponse.json(
            { success: false, error: 'প্রকাশিত নোট ড্রাফট করতে হলে নিশ্চিত করুন (confirmUnpublish)' },
            { status: 409 }
          );
        }
      }

      const lowConfidenceCount = await QuestionBankItem.countDocuments({
        subjectCanonical: subject?.canonical,
        topicCanonical: topic.canonical,
        confidence: 'low',
        ...UNREVIEWED_LOW,
      });
      const errors = validateNoteForStatus({ noteBn }, status, {
        lowConfidenceCount,
        lowConfidenceReviewed: Boolean(body.lowConfidenceReviewed),
      });
      if (errors.length) return NextResponse.json({ success: false, errors }, { status: 400 });

      let note: any;
      if (existingNote) {
        existingNote.noteBn = noteBn;
        existingNote.tricks = tricks;
        existingNote.traps = traps;
        existingNote.linkedResources = linkedResources;
        existingNote.status = status;
        existingNote.categorySlug = categorySlug;
        note = (await existingNote.save()).toObject();
      } else {
        note = (
          await TopicNote.create({ topicKey, categorySlug, noteBn, tricks, traps, linkedResources, status })
        ).toObject();
      }
      return NextResponse.json({ success: true, note });
    }

    if (action === 'create-practice') {
      const topicKey = String(body.topicKey || '');
      const topic = getPrepareTopic(topicKey);
      if (!topic) return NextResponse.json({ success: false, error: 'টপিকটি পাওয়া যায়নি' }, { status: 404 });
      const options = (Array.isArray(body.options) ? body.options : []).map((o: any) => String(o || '').trim());
      const correctIndex = Number(body.correctIndex);
      const explanationBn = String(body.explanationBn || '').trim();
      const difficulty = String(body.difficulty || 'medium');
      const errors = validatePracticeInput({
        question: String(body.question || ''),
        options,
        correctIndex,
        explanationBn,
        topicKey,
        difficulty,
      });
      if (errors.length) return NextResponse.json({ success: false, errors }, { status: 400 });

      const subject = getPrepareSubject(topic.subjectKey);
      const sourceId = `practice-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
      const categorySlug = body.categorySlug ? String(body.categorySlug) : null;
      const item = await QuestionBankItem.create({
        sourceId,
        category: categorySlug ? bankCategoryForPrepareSlug(categorySlug) : null,
        exam: '',
        year: null,
        verified: 'unverified',
        answerIndex: correctIndex,
        sourceName: 'OwlPrep editorial',
        sourceUrl: '',
        isPublished: false,
        cancelled: false,
        stale: false,
        subjectCanonical: subject?.canonical || '',
        subjectLabelBn: subject?.labelBn || '',
        subjectRaw: subject?.canonical || '',
        topicCanonical: topic.canonical,
        topicLabelBn: topic.labelBn,
        topicRaw: topic.canonical,
        question: String(body.question).trim(),
        options,
        correctAnswer: options[correctIndex],
        explanation: explanationBn,
        explanationBn,
        isPractice: true,
        reviewStatus: 'draft',
        subject: mapToSiteSubject(subject?.canonical),
        topic: topic.canonical,
        examTags: [],
        repeatCount: 1,
        repeatLevel: 'standard',
        difficulty,
      });
      return NextResponse.json({ success: true, sourceId: item.sourceId });
    }

    if (['review-practice', 'publish-practice', 'unpublish-practice', 'reject-practice'].includes(action)) {
      const sourceId = String(body.sourceId || '');
      const item: any = await QuestionBankItem.findOne({ sourceId, isPractice: true });
      if (!item) return NextResponse.json({ success: false, error: 'অনুশীলনী প্রশ্নটি পাওয়া যায়নি' }, { status: 404 });

      if (action === 'reject-practice') {
        if (item.reviewStatus === 'published') {
          return NextResponse.json({ success: false, error: 'প্রকাশিত প্রশ্ন সরাসরি মোছা যায় না — প্রথমে অপ্রকাশিত করো' }, { status: 400 });
        }
        await item.deleteOne();
        return NextResponse.json({ success: true });
      }
      if (action === 'review-practice') item.reviewStatus = 'reviewed';
      if (action === 'unpublish-practice') item.reviewStatus = 'draft';
      if (action === 'publish-practice') {
        const errors = validatePracticeForPublish(item);
        if (errors.length) return NextResponse.json({ success: false, errors }, { status: 400 });
        item.reviewStatus = 'published';
      }
      await item.save();
      return NextResponse.json({ success: true, reviewStatus: item.reviewStatus });
    }

    if (action === 'set-explanation') {
      const sourceId = String(body.sourceId || '');
      const explanationBn = String(body.explanationBn || '').trim();
      if (!sourceId || !explanationBn) {
        return NextResponse.json({ success: false, error: 'sourceId ও ব্যাখ্যা দুটোই দরকার' }, { status: 400 });
      }
      const item: any = await QuestionBankItem.findOne({ sourceId });
      if (!item) return NextResponse.json({ success: false, error: 'প্রশ্নটি পাওয়া যায়নি' }, { status: 404 });
      item.explanationBn = explanationBn;
      item.explanation = explanationBn;
      await item.save();
      return NextResponse.json({ success: true });
    }

    if (action === 'mark-confidence-reviewed') {
      const sourceIds = (Array.isArray(body.sourceIds) ? body.sourceIds : []).map((x: any) => String(x)).filter(Boolean);
      const reviewedIds = new Set(
        (Array.isArray(body.reviewedIds) ? body.reviewedIds : []).map((x: any) => String(x))
      );
      if (!sourceIds.length) {
        return NextResponse.json({ success: false, error: 'sourceIds দরকার' }, { status: 400 });
      }
      const email = await getRequestUserEmail(req);
      const toReview = sourceIds.filter((id: string) => reviewedIds.has(id));
      const toUnreview = sourceIds.filter((id: string) => !reviewedIds.has(id));
      if (toReview.length) {
        await QuestionBankItem.updateMany(
          { sourceId: { $in: toReview }, isPractice: { $ne: true } },
          { $set: { confidenceReviewedAt: new Date(), confidenceReviewedBy: email || '' } }
        );
      }
      if (toUnreview.length) {
        await QuestionBankItem.updateMany(
          { sourceId: { $in: toUnreview }, isPractice: { $ne: true } },
          { $set: { confidenceReviewedAt: null, confidenceReviewedBy: '' } }
        );
      }
      return NextResponse.json({ success: true, reviewed: toReview.length, unreviewed: toUnreview.length });
    }

    return NextResponse.json({ success: false, error: 'Unknown action' }, { status: 400 });
  } catch (err: any) {
    console.error('POST /api/admin/prepare error:', err);
    return NextResponse.json({ success: false, error: err?.message || 'Server error' }, { status: 500 });
  }
}
