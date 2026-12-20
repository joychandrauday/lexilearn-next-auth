import { connectDb } from '../db';
import MathProblem from '../models/MathProblem';
import MathFormulaVault from '../models/MathFormulaVault';
import { seedMathIfEmpty } from './math-seeder';

export interface MathQueryOptions {
  stream?: string;
  category?: string;
  topic?: string;
  tier?: string;
  difficulty?: string;
  examTag?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface StreamCountSummary {
  total: number;
  mcq: number;
  written: number;
  formulas: number;
}

export type StreamCountsMap = Record<'bank' | 'bcs' | 'primary_ntrca', StreamCountSummary>;

export async function queryMathProblems(opts: MathQueryOptions = {}) {
  await connectDb();
  await seedMathIfEmpty();

  const stream = opts.stream || 'bank';
  const category = opts.category || 'all';
  const topic = opts.topic || 'all';
  const tier = opts.tier || 'all';
  const difficulty = opts.difficulty || 'all';
  const examTag = opts.examTag || 'all';
  const search = (opts.search || '').trim();
  const page = Math.max(1, opts.page || 1);
  const limit = Math.max(1, opts.limit || 10);
  const skip = (page - 1) * limit;

  const query: Record<string, unknown> = {};
  if (stream !== 'all') query.stream = stream;
  if (category !== 'all') query.category = category;
  if (topic !== 'all') query.topic = topic;

  if (tier !== 'all') {
    if (tier === 'preli_mcq') {
      query.tier = { $in: ['preli_mcq', 'both'] };
    } else if (tier === 'written') {
      query.tier = { $in: ['written', 'both'] };
    }
  }

  if (difficulty !== 'all') query.difficulty = difficulty;
  if (examTag !== 'all' && !examTag.startsWith('সকল') && !examTag.startsWith('All')) {
    // Exam tag labels contain parentheses (e.g. "(NTRCA)") - never treat them as regex.
    const escapedTag = examTag.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    query.examTags = { $regex: escapedTag, $options: 'i' };
  }

  if (search) {
    const escapedSearch = search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const searchRx = new RegExp(escapedSearch, 'i');
    query.$or = [
      { question: searchRx },
      { topic: searchRx },
      { detailedSolution: searchRx },
      { shortcutSolution: searchRx },
      { examTags: { $in: [searchRx] } },
    ];
  }

  // Topic counts for the active stream + tier (ignoring topic filter so all topics show real counts)
  const topicMatch: Record<string, unknown> = {};
  if (stream !== 'all') topicMatch.stream = stream;
  if (tier === 'preli_mcq') topicMatch.tier = { $in: ['preli_mcq', 'both'] };
  else if (tier === 'written') topicMatch.tier = { $in: ['written', 'both'] };

  const [total, questions, streamAgg, formulaAgg, topicAgg] = await Promise.all([
    MathProblem.countDocuments(query),
    MathProblem.find(query)
      .sort({ isTopFrequent: -1, repeatCount: -1, createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    MathProblem.aggregate([
      {
        $group: {
          _id: '$stream',
          total: { $sum: 1 },
          topFrequentCount: { $sum: { $cond: ['$isTopFrequent', 1, 0] } },
          mcq: { $sum: { $cond: [{ $in: ['$tier', ['preli_mcq', 'both']] }, 1, 0] } },
          written: { $sum: { $cond: [{ $in: ['$tier', ['written', 'both']] }, 1, 0] } },
        },
      },
    ]),
    MathFormulaVault.aggregate([
      {
        $group: {
          _id: '$stream',
          formulas: { $sum: { $size: { $ifNull: ['$formulas', []] } } },
        },
      },
    ]),
    MathProblem.aggregate([
      { $match: topicMatch },
      { $group: { _id: '$topic', count: { $sum: 1 } } },
    ]),
  ]);

  const streamCounts: StreamCountsMap = {
    bank: { total: 0, mcq: 0, written: 0, formulas: 0 },
    bcs: { total: 0, mcq: 0, written: 0, formulas: 0 },
    primary_ntrca: { total: 0, mcq: 0, written: 0, formulas: 0 },
  };

  for (const row of streamAgg) {
    const key = row._id as keyof StreamCountsMap;
    if (streamCounts[key]) {
      streamCounts[key].total = row.total || 0;
      streamCounts[key].mcq = row.mcq || 0;
      streamCounts[key].written = row.written || 0;
    }
  }
  for (const row of formulaAgg) {
    const key = row._id as keyof StreamCountsMap;
    if (streamCounts[key]) {
      streamCounts[key].formulas = row.formulas || 0;
    }
  }

  const activeStats =
    stream !== 'all' && streamCounts[stream as keyof StreamCountsMap]
      ? streamCounts[stream as keyof StreamCountsMap]
      : {
          total: streamCounts.bank.total + streamCounts.bcs.total + streamCounts.primary_ntrca.total,
          mcq: streamCounts.bank.mcq + streamCounts.bcs.mcq + streamCounts.primary_ntrca.mcq,
          written:
            streamCounts.bank.written + streamCounts.bcs.written + streamCounts.primary_ntrca.written,
          formulas:
            streamCounts.bank.formulas +
            streamCounts.bcs.formulas +
            streamCounts.primary_ntrca.formulas,
        };

  const topicCounts: Record<string, number> = {};
  for (const row of topicAgg) {
    if (row._id) topicCounts[row._id] = row.count || 0;
  }

  const serialized = questions.map((q: any) => ({
    ...q,
    _id: q._id.toString(),
    createdAt: q.createdAt ? new Date(q.createdAt).toISOString() : undefined,
    updatedAt: q.updatedAt ? new Date(q.updatedAt).toISOString() : undefined,
  }));

  return {
    page,
    limit,
    total,
    hasMore: skip + limit < total,
    questions: serialized,
    availableTopics: Object.keys(topicCounts),
    topicCounts,
    streamCounts,
    summary: {
      totalItems: activeStats.total,
      mcqCount: activeStats.mcq,
      writtenCount: activeStats.written,
      formulaCount: activeStats.formulas,
    },
  };
}
