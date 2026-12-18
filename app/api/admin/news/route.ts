import { NextRequest } from 'next/server';
import { z } from 'zod';
import { connectDb } from '@/lib/db';
import NewsArchive from '@/lib/models/NewsArchive';
import { CATEGORY_META } from '@/lib/scraper/newspaper-scraper';
import { inferArticleContentType } from '@/lib/scraper/live-newspaper-fetcher';
import {
  apiError,
  apiOk,
  checkIdempotency,
  isDryRun,
  isValidDateStr,
  isValidHttpUrl,
  parseJsonWithLimit,
  parsePagination,
  recordAuditLog,
  requireAdminApi,
  zodErrorResponse,
} from '@/lib/admin/api-guard';
import { pingIndexNow } from '@/lib/seo/indexnow';

export const runtime = 'nodejs';

const NewsUpsertSchema = z
  .object({
    title: z.string().trim().min(5, 'Exact source headline is required'),
    source: z.string().trim().min(2, 'source is required'),
    sourceUrl: z.string().trim().refine(isValidHttpUrl, 'Valid sourceUrl is required'),
    publishedAt: z
      .string()
      .trim()
      .min(4, 'publishedAt is required')
      .refine((s) => !Number.isNaN(Date.parse(s)), 'publishedAt must be a valid date/timestamp'),
    isAiSummary: z.boolean(),
    type: z.enum(['news', 'opinion', 'treatise']),
    category: z.enum([
      'national',
      'economy',
      'international',
      'science_environment',
      'sports_awards',
      'opinion',
    ]),
    summary: z.string().trim().min(10, 'summary is required'),
    highYieldFacts: z.array(z.string().trim().min(3)).min(1, 'At least 1 highYieldFact required'),
    focusWritingPoint: z.string().trim().optional(),
    date: z.string().refine(isValidDateStr, 'date must be YYYY-MM-DD').optional(),
    articleLanguage: z.enum(['bn', 'en']).optional(),
    tags: z.array(z.string().trim()).optional(),
  })
  .strict()
  .superRefine((data, ctx) => {
    const inferred = inferArticleContentType(data.sourceUrl);
    if ((data.type === 'opinion' || data.type === 'treatise') && data.category === 'national') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['category'],
        message: 'Opinion/treatise items must not be categorized under national (use category="opinion")',
      });
    }
    if ((inferred === 'opinion' || inferred === 'treatise') && data.type === 'news') {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['type'],
        message: `URL indicates ${inferred}; cannot label as type="news"`,
      });
    }
  });

export async function GET(req: NextRequest) {
  const auth = requireAdminApi(req, 'read');
  if ('response' in auth) return auth.response;

  const sp = new URL(req.url).searchParams;
  const date = (sp.get('date') || '').trim();
  if (date && !isValidDateStr(date)) {
    return apiError('date must be YYYY-MM-DD', 400);
  }

  const { page, limit, skip } = parsePagination(req, 30, 100);
  const filter: Record<string, unknown> = {};
  if (date) filter.date = date;

  await connectDb();
  const [total, items] = await Promise.all([
    NewsArchive.countDocuments(filter),
    NewsArchive.find(filter).sort({ date: -1, createdAt: -1 }).skip(skip).limit(limit).lean(),
  ]);

  return apiOk({
    items,
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  });
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  const auth = requireAdminApi(req, 'daily-write');
  if ('response' in auth) return auth.response;

  const parsedBody = await parseJsonWithLimit(req);
  if ('response' in parsedBody) return parsedBody.response;

  const dryRun = isDryRun(req);
  const validation = NewsUpsertSchema.safeParse(parsedBody.body);
  if (!validation.success) {
    return zodErrorResponse(validation.error, 400);
  }

  const d = validation.data;
  const targetDate =
    d.date || new Date(d.publishedAt).toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });

  if (!dryRun) {
    const idem = await checkIdempotency(req, '/api/admin/news', parsedBody.payloadHash);
    if (idem.replayedResponse) return idem.replayedResponse;
  }

  if (dryRun) {
    return apiOk({ dryRun: true, sourceUrl: d.sourceUrl, date: targetDate, contentType: d.type });
  }

  await connectDb();
  const categoryBn = CATEGORY_META[d.category]?.labelBn || 'জাতীয় ও প্রশাসন';
  const saved = await NewsArchive.findOneAndUpdate(
    { sourceUrl: d.sourceUrl },
    {
      $set: {
        title: d.title,
        summary: d.summary,
        examTakeaway: d.highYieldFacts.join(' | '),
        focusWritingPoint: d.focusWritingPoint || '',
        category: d.category,
        categoryBn,
        source: d.source,
        sourceUrl: d.sourceUrl,
        publishedAt: d.publishedAt,
        isAiSummary: d.isAiSummary,
        contentType: d.type,
        articleLanguage: d.articleLanguage || 'bn',
        date: targetDate,
        tags: d.tags || [],
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
  ).lean();

  const snap = { id: String(saved._id), sourceUrl: d.sourceUrl, date: targetDate };
  await recordAuditLog({
    ctx: auth.ctx,
    method: 'POST',
    endpoint: '/api/admin/news',
    idempotencyKey: req.headers.get('idempotency-key') || undefined,
    payloadHash: parsedBody.payloadHash,
    dryRun: false,
    statusCode: 200,
    ok: true,
    recordId: snap.id,
    responseSnapshot: snap,
    startedAt,
  });

  await pingIndexNow(['/news-archive', `/news-archive/${targetDate}`]);

  return apiOk(saved);
}
