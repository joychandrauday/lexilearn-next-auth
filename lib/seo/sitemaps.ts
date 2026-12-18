import { unstable_cache } from 'next/cache';
import { addDays, todayDhaka } from '../date-dhaka';
import { connectDb } from '../db';
import QuestionBankItem from '../models/QuestionBank';
import TopicNote from '../models/TopicNote';
import Circular from '../models/Circular';
import TodayEdition from '../models/TodayEdition';
import ExamTrick from '../models/ExamTrick';
import NewsArchive from '../models/NewsArchive';
import { publishableFilter } from '../prepare/queries';
import {
  prepareSlugForBankCategory,
  subjectKeyForCanonical,
  topicKeyForBankRow,
} from '../prepare/taxonomy';
import { buildPaperSlug } from '../prepare/paper-slug';
import { AUDITED_EXAM_TRICKS } from '../exam-tricks/seed-data';
import { getDhakaDateStr, validatePublicTrick } from '../exam-tricks/helpers';

export const BASE_URL = 'https://growwithowl.com';

export interface SitemapUrlEntry {
  loc: string;
  lastmod?: string;
  changefreq?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly';
  priority?: number;
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toIsoDate(d?: Date | string | null): string | undefined {
  if (!d) return undefined;
  const date = typeof d === 'string' ? new Date(d) : d;
  if (Number.isNaN(date.getTime())) return undefined;
  return date.toISOString();
}

export function renderUrlSetXml(entries: SitemapUrlEntry[]): string {
  const rows = entries
    .map((e) => {
      const parts = [`<loc>${escapeXml(e.loc)}</loc>`];
      if (e.lastmod) parts.push(`<lastmod>${escapeXml(e.lastmod)}</lastmod>`);
      if (e.changefreq) parts.push(`<changefreq>${e.changefreq}</changefreq>`);
      if (typeof e.priority === 'number') parts.push(`<priority>${e.priority.toFixed(2)}</priority>`);
      return `<url>${parts.join('')}</url>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}\n</urlset>`;
}

export function renderSitemapIndexXml(sitemaps: Array<{ loc: string; lastmod?: string }>): string {
  const rows = sitemaps
    .map((s) => {
      const parts = [`<loc>${escapeXml(s.loc)}</loc>`];
      if (s.lastmod) parts.push(`<lastmod>${escapeXml(s.lastmod)}</lastmod>`);
      return `<sitemap>${parts.join('')}</sitemap>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${rows}\n</sitemapindex>`;
}

export function xmlResponse(xml: string): Response {
  return new Response(xml, {
    status: 200,
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, s-maxage=3600, stale-while-revalidate=86400',
    },
  });
}

export const getPagesSitemapEntries = unstable_cache(
  async (): Promise<SitemapUrlEntry[]> => {
    const todayIso = new Date().toISOString();
    const pages: Array<{ path: string; priority: number; changefreq: SitemapUrlEntry['changefreq'] }> = [
      { path: '', priority: 1.0, changefreq: 'daily' },
      { path: '/daily-10', priority: 0.95, changefreq: 'daily' },
      { path: '/prepare', priority: 0.95, changefreq: 'daily' },
      { path: '/prepare/bcs', priority: 0.9, changefreq: 'weekly' },
      { path: '/prepare/bank', priority: 0.9, changefreq: 'weekly' },
      { path: '/prepare/bb-ad', priority: 0.9, changefreq: 'weekly' },
      { path: '/prepare/combined-bank', priority: 0.9, changefreq: 'weekly' },
      { path: '/prepare/ntrca', priority: 0.85, changefreq: 'weekly' },
      { path: '/prepare/primary', priority: 0.85, changefreq: 'weekly' },
      { path: '/prepare/govt', priority: 0.85, changefreq: 'weekly' },
      { path: '/prepare/bcs/mock', priority: 0.85, changefreq: 'weekly' },
      { path: '/prepare/bank/mock', priority: 0.85, changefreq: 'weekly' },
      { path: '/prepare/bb-ad/mock', priority: 0.85, changefreq: 'weekly' },
      { path: '/prepare/combined-bank/mock', priority: 0.85, changefreq: 'weekly' },
      { path: '/prepare/ntrca/mock', priority: 0.8, changefreq: 'weekly' },
      { path: '/prepare/primary/mock', priority: 0.8, changefreq: 'weekly' },
      { path: '/prepare/govt/mock', priority: 0.8, changefreq: 'weekly' },
      { path: '/question-bank', priority: 0.9, changefreq: 'daily' },
      { path: '/papers', priority: 0.9, changefreq: 'weekly' },
      { path: '/circulars', priority: 0.9, changefreq: 'daily' },
      { path: '/concept-lab', priority: 0.9, changefreq: 'daily' },
      { path: '/news-archive', priority: 0.9, changefreq: 'daily' },
      { path: '/feed', priority: 0.85, changefreq: 'hourly' },
      { path: '/words', priority: 0.85, changefreq: 'daily' },
      { path: '/bangla/shobdo', priority: 0.85, changefreq: 'daily' },
      { path: '/bangla/baghdhara', priority: 0.85, changefreq: 'daily' },
      { path: '/packs', priority: 0.85, changefreq: 'daily' },
      { path: '/battle', priority: 0.75, changefreq: 'daily' },
      { path: '/pomodoro', priority: 0.75, changefreq: 'weekly' },
      { path: '/about', priority: 0.7, changefreq: 'monthly' },
      { path: '/methodology', priority: 0.7, changefreq: 'monthly' },
      { path: '/source-policy', priority: 0.7, changefreq: 'monthly' },
      { path: '/correction-policy', priority: 0.7, changefreq: 'monthly' },
      { path: '/privacy', priority: 0.5, changefreq: 'yearly' },
      { path: '/terms', priority: 0.5, changefreq: 'yearly' },
    ];
    return pages.map((p) => ({
      loc: `${BASE_URL}${p.path}`,
      lastmod: todayIso,
      changefreq: p.changefreq,
      priority: p.priority,
    }));
  },
  ['sitemap-pages-v1'],
  { revalidate: 3600 }
);

export const getTopicsSitemapEntries = unstable_cache(
  async (): Promise<SitemapUrlEntry[]> => {
    const entries: SitemapUrlEntry[] = [];
    try {
      await connectDb();
      const [combos, notes] = await Promise.all([
        QuestionBankItem.aggregate([
          { $match: publishableFilter() },
          {
            $group: {
              _id: {
                category: '$category',
                subjectCanonical: '$subjectCanonical',
                topicCanonical: '$topicCanonical',
              },
              lastUpdated: { $max: '$updatedAt' },
            },
          },
        ]),
        TopicNote.find({ status: 'published' })
          .select('topicKey categorySlug updatedAt')
          .lean(),
      ]);

      const noteUpdatedMap = new Map<string, Date>();
      for (const n of notes as any[]) {
        const key = `${n.categorySlug || '*'}:${n.topicKey}`;
        if (n.updatedAt) noteUpdatedMap.set(key, new Date(n.updatedAt));
      }

      const subjectLastMod = new Map<string, Date>();
      const seenTopicUrls = new Set<string>();

      for (const c of combos as any[]) {
        const cat = prepareSlugForBankCategory(c._id.category);
        const sk = subjectKeyForCanonical(c._id.subjectCanonical);
        const tk = topicKeyForBankRow(c._id.subjectCanonical, c._id.topicCanonical);
        if (!cat || !sk || !tk) continue;

        const noteDate = noteUpdatedMap.get(`${cat}:${tk}`) || noteUpdatedMap.get(`*:${tk}`);
        const itemDate = c.lastUpdated ? new Date(c.lastUpdated) : undefined;
        const maxDate =
          noteDate && itemDate
            ? noteDate > itemDate
              ? noteDate
              : itemDate
            : noteDate || itemDate;

        const subjectUrl = `${BASE_URL}/prepare/${cat}/${sk}`;
        const prevSubj = subjectLastMod.get(subjectUrl);
        if (!prevSubj || (maxDate && maxDate > prevSubj)) {
          if (maxDate) subjectLastMod.set(subjectUrl, maxDate);
          else if (!prevSubj) subjectLastMod.set(subjectUrl, new Date());
        }

        const topicUrl = `${BASE_URL}/prepare/${cat}/${sk}/${tk}`;
        if (!seenTopicUrls.has(topicUrl)) {
          seenTopicUrls.add(topicUrl);
          entries.push({
            loc: topicUrl,
            lastmod: toIsoDate(maxDate),
            changefreq: 'weekly',
            priority: 0.75,
          });
        }
      }

      for (const [url, dt] of subjectLastMod.entries()) {
        entries.push({
          loc: url,
          lastmod: toIsoDate(dt),
          changefreq: 'weekly',
          priority: 0.8,
        });
      }
    } catch {
      // Return whatever was collected
    }
    return entries;
  },
  ['sitemap-topics-v1'],
  { revalidate: 3600 }
);

export const getPapersSitemapEntries = unstable_cache(
  async (): Promise<SitemapUrlEntry[]> => {
    const entries: SitemapUrlEntry[] = [
      {
        loc: `${BASE_URL}/papers`,
        lastmod: new Date().toISOString(),
        changefreq: 'weekly',
        priority: 0.9,
      },
    ];
    try {
      await connectDb();
      const papers = await QuestionBankItem.aggregate([
        {
          $match: publishableFilter({
            isPractice: { $ne: true },
            exam: { $exists: true, $ne: '' },
          }),
        },
        {
          $group: {
            _id: { exam: '$exam', year: '$year' },
            count: { $sum: 1 },
            lastUpdated: { $max: '$updatedAt' },
          },
        },
        { $match: { count: { $gte: 1 } } },
        { $sort: { '_id.year': -1, count: -1 } },
      ]);

      const seenSlugs = new Set<string>();
      for (const p of papers as any[]) {
        const exam = String(p._id?.exam || '').trim();
        const year = typeof p._id?.year === 'number' ? p._id.year : null;
        if (!exam) continue;
        const slug = buildPaperSlug(exam, year);
        if (!slug || seenSlugs.has(slug)) continue;
        seenSlugs.add(slug);
        entries.push({
          loc: `${BASE_URL}/papers/${encodeURIComponent(slug)}`,
          lastmod: toIsoDate(p.lastUpdated),
          changefreq: 'monthly',
          priority: 0.8,
        });
      }
    } catch {
      // fallback to index only
    }
    return entries;
  },
  ['sitemap-papers-v1'],
  { revalidate: 3600 }
);

export const getCircularsSitemapEntries = unstable_cache(
  async (): Promise<SitemapUrlEntry[]> => {
    const entries: SitemapUrlEntry[] = [
      {
        loc: `${BASE_URL}/circulars`,
        lastmod: new Date().toISOString(),
        changefreq: 'daily',
        priority: 0.9,
      },
    ];
    try {
      await connectDb();
      const docs = await Circular.find({
        sourceUrl: { $exists: true, $ne: '' },
      })
        .select('_id status updatedAt lastCheckedAt')
        .sort({ updatedAt: -1 })
        .lean();

      for (const d of docs as any[]) {
        entries.push({
          loc: `${BASE_URL}/circulars/${String(d._id)}`,
          lastmod: toIsoDate(d.updatedAt || d.lastCheckedAt),
          changefreq: d.status === 'open' || d.status === 'exam' ? 'daily' : 'monthly',
          priority: d.status === 'open' || d.status === 'exam' ? 0.85 : 0.6,
        });
      }
    } catch {
      // fallback to index only
    }
    return entries;
  },
  ['sitemap-circulars-v1'],
  { revalidate: 3600 }
);

export const getTodaySitemapEntries = unstable_cache(
  async (): Promise<SitemapUrlEntry[]> => {
    const today = todayDhaka();
    const editionMap = new Map<string, Date>();
    try {
      await connectDb();
      const editions = await TodayEdition.find({})
        .select('date updatedAt')
        .sort({ date: -1 })
        .limit(45)
        .lean();
      for (const e of editions as any[]) {
        if (e.date && e.updatedAt) editionMap.set(e.date, new Date(e.updatedAt));
      }
    } catch {
      // ignore
    }

    const entries: SitemapUrlEntry[] = [
      {
        loc: `${BASE_URL}/today`,
        lastmod: toIsoDate(editionMap.get(today)) || `${today}T00:00:00.000Z`,
        changefreq: 'daily',
        priority: 0.95,
      },
      {
        loc: `${BASE_URL}/today/archive`,
        lastmod: toIsoDate(editionMap.get(today)) || `${today}T00:00:00.000Z`,
        changefreq: 'daily',
        priority: 0.8,
      },
    ];

    for (let i = -30; i <= 0; i++) {
      const d = addDays(today, i);
      entries.push({
        loc: `${BASE_URL}/today/${d}`,
        lastmod: toIsoDate(editionMap.get(d)) || `${d}T00:00:00.000Z`,
        changefreq: i === 0 ? 'daily' : 'weekly',
        priority: i === 0 ? 0.9 : 0.75,
      });
    }
    return entries;
  },
  ['sitemap-today-v1'],
  { revalidate: 3600 }
);

export const getConceptsSitemapEntries = unstable_cache(
  async (): Promise<SitemapUrlEntry[]> => {
    const dateStr = getDhakaDateStr();
    const byId = new Map<string, { lastmod?: string }>();

    for (const t of AUDITED_EXAM_TRICKS) {
      byId.set(t.id, { lastmod: t.updatedAt || `${t.publishDate || dateStr}T00:00:00.000Z` });
    }

    try {
      await connectDb();
      const docs = await ExamTrick.find({
        status: 'published',
        publishDate: { $lte: dateStr },
      })
        .select('id updatedAt publishDate titleBn hookQuestion options correctIndex latex plain whenToUse example trap subject')
        .lean();

      for (const d of docs as any[]) {
        const valid = validatePublicTrick({
          id: d.id,
          titleBn: d.titleBn,
          subject: d.subject,
          latex: d.latex,
          plain: d.plain,
          whenToUse: d.whenToUse,
          example: d.example,
          trap: d.trap,
          hookQuestion: d.hookQuestion,
          options: d.options,
          correctIndex: d.correctIndex,
        });
        if (valid) {
          byId.set(valid.id, {
            lastmod: toIsoDate(d.updatedAt) || `${d.publishDate || dateStr}T00:00:00.000Z`,
          });
        }
      }
    } catch {
      // static fallback kept
    }

    const entries: SitemapUrlEntry[] = [
      {
        loc: `${BASE_URL}/concept-lab`,
        lastmod: new Date().toISOString(),
        changefreq: 'daily',
        priority: 0.9,
      },
    ];
    for (const [id, meta] of byId.entries()) {
      entries.push({
        loc: `${BASE_URL}/concept-lab/${encodeURIComponent(id)}`,
        lastmod: meta.lastmod,
        changefreq: 'weekly',
        priority: 0.75,
      });
    }
    return entries;
  },
  ['sitemap-concepts-v1'],
  { revalidate: 3600 }
);

export const getNewsSitemapEntries = unstable_cache(
  async (): Promise<SitemapUrlEntry[]> => {
    const entries: SitemapUrlEntry[] = [];
    try {
      await connectDb();
      const dates = await NewsArchive.aggregate([
        {
          $group: {
            _id: '$date',
            count: { $sum: 1 },
            lastUpdated: { $max: '$updatedAt' },
          },
        },
        { $match: { count: { $gte: 1 } } },
        { $sort: { _id: -1 } },
        { $limit: 60 },
      ]);

      const latestMod = (dates[0] as any)?.lastUpdated
        ? toIsoDate((dates[0] as any).lastUpdated)
        : new Date().toISOString();

      entries.push({
        loc: `${BASE_URL}/news-archive`,
        lastmod: latestMod,
        changefreq: 'daily',
        priority: 0.9,
      });

      for (const row of dates as any[]) {
        if (!row._id) continue;
        entries.push({
          loc: `${BASE_URL}/news-archive/${encodeURIComponent(String(row._id))}`,
          lastmod: toIsoDate(row.lastUpdated),
          changefreq: 'daily',
          priority: 0.75,
        });
      }
    } catch {
      entries.push({
        loc: `${BASE_URL}/news-archive`,
        lastmod: new Date().toISOString(),
        changefreq: 'daily',
        priority: 0.9,
      });
    }
    return entries;
  },
  ['sitemap-news-v1'],
  { revalidate: 3600 }
);
