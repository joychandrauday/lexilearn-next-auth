import { unstable_cache } from 'next/cache';
import { connectDb } from '../db';
import QuestionBankItem from '../models/QuestionBank';
import { publishableFilter } from './queries';
import { buildPaperSlug, formatPaperTitleBn } from './paper-slug';

export interface PaperCatalogItem {
  slug: string;
  exam: string;
  year: number | null;
  category: string | null;
  count: number;
  preview?: string;
}

export interface PapersQueryResult {
  papers: PaperCatalogItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  years: number[];
}

export function inferPaperExamBucket(p: PaperCatalogItem): string {
  const cat = (p.category || '').toLowerCase();
  if (cat === 'bcs' || cat === 'bank' || cat === 'ntrca' || cat === 'primary' || cat === 'govt') {
    return cat;
  }
  const text = `${p.exam} ${p.slug}`.toLowerCase();
  if (/bcs|বিসিএস/.test(text)) return 'bcs';
  if (/bank|bb|ব্যাংক|সমন্বিত/.test(text)) return 'bank';
  if (/ntrca|নিবন্ধন|এনটিআরসিএ/.test(text)) return 'ntrca';
  if (/primary|প্রাথমিক|প্রাইমারি/.test(text)) return 'primary';
  return 'govt';
}

export const getPapersCatalog = unstable_cache(
  async (): Promise<PaperCatalogItem[]> => {
    await connectDb();
    const rows = await QuestionBankItem.aggregate([
      {
        $match: publishableFilter({
          isPractice: { $ne: true },
          exam: { $exists: true, $ne: '' },
        }),
      },
      {
        $sort: { year: -1, _id: 1 },
      },
      {
        $group: {
          _id: { exam: '$exam', year: '$year', category: '$category' },
          count: { $sum: 1 },
          preview: { $first: '$question' },
        },
      },
      { $match: { count: { $gte: 1 } } },
      { $sort: { '_id.year': -1, count: -1 } },
    ]);

    const dedup = new Map<string, PaperCatalogItem>();
    for (const r of rows as any[]) {
      const exam = String(r._id?.exam || '').trim();
      const year = typeof r._id?.year === 'number' ? r._id.year : null;
      const category = r._id?.category || null;
      if (!exam) continue;
      const slug = buildPaperSlug(exam, year);
      const existing = dedup.get(slug);
      if (existing) {
        existing.count += r.count;
        if (!existing.preview && r.preview) existing.preview = String(r.preview).slice(0, 140);
      } else {
        dedup.set(slug, {
          slug,
          exam,
          year,
          category,
          count: r.count,
          preview: r.preview ? String(r.preview).slice(0, 140) : undefined,
        });
      }
    }
    return Array.from(dedup.values()).sort((a, b) => {
      const ya = a.year ?? 0;
      const yb = b.year ?? 0;
      if (yb !== ya) return yb - ya;
      return b.count - a.count;
    });
  },
  ['papers-index-v3'],
  { revalidate: 3600 }
);

export async function queryPapersCatalog(opts: {
  exam?: string;
  year?: string;
  q?: string;
  page?: number;
  limit?: number;
} = {}): Promise<PapersQueryResult> {
  const allPapers = await getPapersCatalog().catch(() => []);
  const exam = (opts.exam || 'all').toLowerCase();
  const year = opts.year || 'all';
  const q = (opts.q || '').trim().toLowerCase();
  const limit = Math.min(60, Math.max(1, Number(opts.limit) || 24));

  const yearSet = new Set<number>();
  for (const p of allPapers) {
    if (typeof p.year === 'number' && p.year > 1900) yearSet.add(p.year);
  }
  const years = Array.from(yearSet).sort((a, b) => b - a);

  const filtered = allPapers.filter((p) => {
    if (exam !== 'all' && inferPaperExamBucket(p) !== exam) return false;
    if (year !== 'all' && String(p.year || '') !== year) return false;
    if (!q) return true;
    const title = formatPaperTitleBn(p.exam, p.year).toLowerCase();
    const prev = (p.preview || '').toLowerCase();
    return (
      title.includes(q) ||
      p.exam.toLowerCase().includes(q) ||
      prev.includes(q) ||
      String(p.year || '').includes(q)
    );
  });

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.min(totalPages, Math.max(1, Number(opts.page) || 1));
  const start = (page - 1) * limit;
  const papers = filtered.slice(start, start + limit);

  return { papers, total, page, limit, totalPages, years };
}
