import { NextRequest, NextResponse } from 'next/server';
import { unstable_cache } from 'next/cache';
import { connectDb } from '../../../lib/db';
import QuestionBankItem from '../../../lib/models/QuestionBank';
import UserProfile from '../../../lib/models/UserProfile';
import AspirantItem from '../../../lib/models/AspirantItem';
import { getRequestUserEmail } from '../../../lib/request-user';
import { withQuestionLabels, toPracticeQuestion } from '../../../lib/question-bank-view';
import { getTopicLabelBn } from '../../../lib/question-bank-taxonomy';
import { recordAttempt } from '../../../lib/attempts';
import { addMistakeToVault } from '../../../lib/mistakes';
import { publishableFilter } from '../../../lib/prepare/queries';

const CATEGORIES = ['bcs', 'bank', 'primary', 'ntrca', 'psc-noncadre'];
const EXAM_ALIASES: Record<string, string> = {
  bcs: 'bcs',
  bank: 'bank',
  primary: 'primary',
  ntrca: 'ntrca',
  psc: 'psc-noncadre',
  'psc-noncadre': 'psc-noncadre',
};

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** Practice mode must never leak the answer to the client. */
function toPractice(question: any) {
  const {
    correctAnswer,
    answerIndex,
    explanation,
    mnemonic,
    ...safe
  } = question;
  return safe;
}

function withLabels(question: any) {
  return withQuestionLabels(question);
}

const getCachedGlobalSummary = unstable_cache(
  async () => {
    await connectDb();
    const [stats, sourceRows] = await Promise.all([
      QuestionBankItem.aggregate([
        { $match: publishableFilter() },
        { $sort: { repeatCount: -1, sourceId: 1 } },
        { $addFields: { _groupKey: { $ifNull: ['$repeatGroupId', '$sourceId'] } } },
        { $group: { _id: '$_groupKey', doc: { $first: '$$ROOT' } } },
        { $replaceRoot: { newRoot: '$doc' } },
        {
          $addFields: {
            _dc: {
              $cond: [
                {
                  $and: [
                    { $ne: ['$repeatGroupId', null] },
                    { $gt: [{ $size: { $ifNull: ['$examTags', []] } }, 0] },
                  ],
                },
                { $size: '$examTags' },
                { $ifNull: ['$repeatCount', 1] },
              ],
            },
          },
        },
        {
          $group: {
            _id: null,
            totalItems: { $sum: 1 },
            superHigh: { $sum: { $cond: [{ $gte: ['$_dc', 5] }, 1, 0] } },
            frequent: {
              $sum: { $cond: [{ $and: [{ $gte: ['$_dc', 3] }, { $lt: ['$_dc', 5] }] }, 1, 0] },
            },
          },
        },
      ]),
      QuestionBankItem.countDocuments(publishableFilter()),
    ]);
    return { ...(stats[0] || { totalItems: 0, superHigh: 0, frequent: 0 }), sourceRows };
  },
  ['question-bank-global-summary-v1'],
  { revalidate: 600 }
);

const getCachedTopicKeys = unstable_cache(
  async (subject: string, subjectCanonical: string) => {
    await connectDb();
    const topicQuery: any = { isPublished: true };
    if (subject !== 'all') topicQuery.subject = subject;
    if (subjectCanonical !== 'all') topicQuery.subjectCanonical = subjectCanonical;
    return QuestionBankItem.distinct('topic', topicQuery) as Promise<string[]>;
  },
  ['question-bank-topic-keys-v1'],
  { revalidate: 600 }
);

const getCachedQuestionBankList = unstable_cache(
  async (params: {
    subject: string;
    subjectCanonical: string;
    topic: string;
    repeatLevel: string;
    repeatOnly: boolean;
    category: string;
    exam: string;
    year: string;
    sort: string;
    search: string;
    page: number;
    limit: number;
  }) => {
    await connectDb();
    const {
      subject,
      subjectCanonical,
      topic,
      repeatLevel,
      repeatOnly,
      category,
      exam,
      year,
      sort,
      search,
      page,
      limit,
    } = params;
    const skip = (page - 1) * limit;

    const filters: any[] = [
      { cancelled: { $ne: true }, stale: { $ne: true } },
      {
        $or: [
          { isPublished: true, verified: 'cross-checked' },
          { isPractice: true, reviewStatus: 'published' },
        ],
      },
    ];

    if (subject !== 'all') filters.push({ subject });
    if (subjectCanonical !== 'all') filters.push({ subjectCanonical });
    if (topic !== 'all') filters.push({ topic });
    if (repeatLevel !== 'all') filters.push({ repeatLevel });
    if (repeatOnly) filters.push({ repeatCount: { $gte: 2 } });
    if (category !== 'all' && CATEGORIES.includes(category)) filters.push({ category });
    if (exam !== 'all') {
      const alias = EXAM_ALIASES[exam];
      if (alias) filters.push({ category: alias });
      else filters.push({ exam });
    }
    if (year && Number.isInteger(Number(year))) filters.push({ year: Number(year) });
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filters.push({
        $or: [
          { question: rx },
          { topic: rx },
          { topicLabelBn: rx },
          { exam: rx },
          { examTags: rx },
        ],
      });
    }

    const query: any = { $and: filters };
    const sortSpec: any =
      sort === 'source' ? { sourceId: 1 } : { repeatCount: -1, sourceId: 1 };
    const dedupe = sort !== 'source';

    if (dedupe) {
      const res: any[] = await QuestionBankItem.aggregate([
        { $match: query },
        { $sort: sortSpec },
        { $addFields: { _groupKey: { $ifNull: ['$repeatGroupId', '$sourceId'] } } },
        { $group: { _id: '$_groupKey', doc: { $first: '$$ROOT' } } },
        { $replaceRoot: { newRoot: '$doc' } },
        { $sort: sortSpec },
        {
          $facet: {
            meta: [{ $count: 'n' }],
            items: [{ $skip: skip }, { $limit: limit }],
          },
        },
      ]);
      return {
        total: res[0]?.meta?.[0]?.n || 0,
        rawQuestions: (res[0]?.items || []).map((q: any) => ({ ...q, _id: String(q._id) })),
      };
    }

    const [total, rawQuestions] = await Promise.all([
      QuestionBankItem.countDocuments(query),
      QuestionBankItem.find(query).sort(sortSpec).skip(skip).limit(limit).lean(),
    ]);
    return {
      total,
      rawQuestions: (rawQuestions as any[]).map((q) => ({ ...q, _id: String(q._id) })),
    };
  },
  ['question-bank-list-v1'],
  { revalidate: 120, tags: ['question-bank'] }
);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const subject = searchParams.get('subject') || 'all';
    const subjectCanonical = searchParams.get('subjectCanonical') || 'all';
    const topic = searchParams.get('topic') || 'all';
    const repeatLevel = searchParams.get('repeatLevel') || 'all';
    const repeatOnly = ['1', 'true'].includes(searchParams.get('repeatOnly') || '');
    const category = searchParams.get('category') || 'all';
    const exam = searchParams.get('exam') || 'all';
    const year = searchParams.get('year') || '';
    const mode = searchParams.get('mode') || 'study';
    const sort = searchParams.get('sort') || 'repeat';
    const search = (searchParams.get('search') || '').trim();
    const page = Math.max(1, parseInt(searchParams.get('page') || '1', 10));
    const limit = Math.min(50, Math.max(1, parseInt(searchParams.get('limit') || '15', 10)));
    const skip = (page - 1) * limit;

    const [{ total, rawQuestions }, summaryBase, topicKeys] = await Promise.all([
      getCachedQuestionBankList({
        subject,
        subjectCanonical,
        topic,
        repeatLevel,
        repeatOnly,
        category,
        exam,
        year,
        sort,
        search,
        page,
        limit,
      }),
      getCachedGlobalSummary(),
      getCachedTopicKeys(subject, subjectCanonical),
    ]);

    const questions = rawQuestions.map((q: any) => {
      const labelled = withLabels(q);
      return mode === 'practice' ? toPractice(labelled) : labelled;
    });

    const topicLabels: Record<string, string> = {};
    for (const key of topicKeys) topicLabels[key] = getTopicLabelBn(key);

    const summary = {
      ...summaryBase,
      totalItems: summaryBase.totalItems || total,
    };

    return NextResponse.json(
      {
        success: true,
        page,
        limit,
        total,
        hasMore: skip + limit < total,
        mode,
        questions,
        topics: topicKeys,
        topicLabels,
        summary,
      },
      {
        headers: {
          'Cache-Control': 'public, s-maxage=120, stale-while-revalidate=300',
        },
      }
    );
  } catch (error: any) {
    console.error('GET /api/question-bank error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    await connectDb();
    const body = await req.json();
    const { action, questionId, selectedOption, selectedIndex, userFailedAnswer } = body;

    const cleanEmail = await getRequestUserEmail(req);

    // 1. RECORD QUESTION ATTEMPT - correctness is checked here, server-side.
    if (action === 'attempt') {
      if (!questionId) {
        return NextResponse.json({ error: 'questionId required' }, { status: 400 });
      }

      const item = await QuestionBankItem.findById(questionId);
      if (!item || (item.sourceId && !item.isPublished)) {
        return NextResponse.json({ error: 'Question not found' }, { status: 404 });
      }

      const optionIndex = Number.isInteger(selectedIndex)
        ? selectedIndex
        : typeof selectedOption === 'string'
          ? item.options.indexOf(selectedOption)
          : -1;

      if (optionIndex < 0 || optionIndex >= item.options.length) {
        return NextResponse.json(
          { error: 'selectedOption or selectedIndex required' },
          { status: 400 }
        );
      }

      if (item.answerIndex < 0 && !item.correctAnswer) {
        return NextResponse.json({ error: 'This question is cancelled' }, { status: 400 });
      }

      const isCorrect =
        item.answerIndex >= 0
          ? optionIndex === item.answerIndex
          : item.options[optionIndex] === item.correctAnswer;

      item.solvedCount = (item.solvedCount || 0) + 1;
      if (isCorrect) item.correctCount = (item.correctCount || 0) + 1;
      await item.save();

      // Reward XP only for a logged-in, verified-correct answer.
      if (cleanEmail && isCorrect) {
        await UserProfile.findOneAndUpdate(
          { email: cleanEmail },
          { $inc: { contributionPoints: 5 } },
          { upsert: true }
        );
      }

      await recordAttempt({
        email: cleanEmail,
        source: 'question-bank',
        questionSourceId: item.sourceId,
        subject: item.subjectCanonical,
        topic: item.topicCanonical || item.topic,
        isCorrect,
      });

      return NextResponse.json({
        success: true,
        isCorrect,
        correctAnswer: item.correctAnswer,
        answerIndex: item.answerIndex,
        solvedCount: item.solvedCount,
        correctCount: item.correctCount,
      });
    }

    // 2. SYNC WRONG ANSWER TO MISTAKE VAULT
    if (action === 'sync-mistake') {
      if (!cleanEmail) {
        return NextResponse.json({ error: 'User login required' }, { status: 401 });
      }

      const item = await QuestionBankItem.findById(questionId);
      if (!item) {
        return NextResponse.json({ error: 'Question not found' }, { status: 404 });
      }

      await addMistakeToVault({
        email: cleanEmail,
        question: item.question,
        correctMeaning: `${item.correctAnswer}${item.explanation ? ` — ${item.explanation}` : ''}`,
        userFailedAnswer: userFailedAnswer || '',
        exam: item.category || 'bcs',
        itemType: 'mcq',
        questionSourceId: item.sourceId,
        subject: item.subjectCanonical,
        topic: item.topicCanonical || item.topic,
      });

      return NextResponse.json({
        success: true,
        message: 'প্রশ্নটি সফলভাবে আপনার ভুলের খাতায় যুক্ত হয়েছে!',
      });
    }

    // 3. 1-CLICK SAVE TO PERSONAL NOTEBOOK
    if (action === 'save-to-notebook') {
      if (!cleanEmail) {
        return NextResponse.json({ error: 'User login required' }, { status: 401 });
      }

      const item = await QuestionBankItem.findById(questionId);
      if (!item) {
        return NextResponse.json({ error: 'Question not found' }, { status: 404 });
      }

      await AspirantItem.create({
        userEmail: cleanEmail,
        title: item.question,
        content: `সঠিক উত্তর: ${item.correctAnswer}\n\nব্যাখ্যা: ${item.explanation}\n\nটপিক: ${getTopicLabelBn(item.topicCanonical || item.topic)}\nরিপিট ইনডেক্স: ${item.repeatCount} বার এসেছে।`,
        secondaryText: `সঠিক উত্তর: ${item.correctAnswer}`,
        mnemonic: item.mnemonic || '',
        subject: item.subject,
        category: 'বিগত বছরের প্রশ্নব্যাংক',
        tags: [...(item.examTags || []), item.topicLabelBn || item.topic, 'Repeat Index'],
        targetExam: 'BCS & Bank',
        priority: 'high',
        isMastered: false,
        reviewCount: 0,
      });

      return NextResponse.json({
        success: true,
        message: 'প্রশ্নটি সফলভাবে আপনার প্রস্তুতি নোটবুকে সেভ হয়েছে!',
      });
    }

    return NextResponse.json({ error: 'Unknown action' }, { status: 400 });
  } catch (error: any) {
    console.error('POST /api/question-bank error:', error);
    return NextResponse.json(
      { success: false, error: error.message || 'Server error' },
      { status: 500 }
    );
  }
}
