import type { Metadata } from 'next';
import Link from 'next/link';
import { unstable_cache } from 'next/cache';
import { connectDb } from '../../lib/db';
import QuestionBankItem from '../../lib/models/QuestionBank';
import { publishableFilter } from '../../lib/prepare/queries';
import { buildPaperSlug, formatPaperTitleBn } from '../../lib/prepare/paper-slug';
import { toBnDigits } from '../../lib/bn-digits';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema, buildItemListSchema } from '../../lib/seo/schema';
import { buildCanonicalAlternates, buildOgMetadata } from '../../lib/seo/metadata';
import PapersCatalogClient, { PaperCatalogItem } from '../../components/papers/PapersCatalogClient';
import Footer from '../../components/Footer';

export const revalidate = 3600;

export const metadata: Metadata = {
  title: 'বিগত বছরের প্রশ্নপত্র (Previous Year Papers) — বিসিএস, ব্যাংক ও সরকারি চাকরি',
  description:
    'বিসিএস প্রিলিমিনারি, বাংলাদেশ ব্যাংক AD, সমন্বিত ব্যাংক, প্রাইমারি ও এনটিআরসিএর যাচাই করা বিগত বছরের প্রশ্নপত্র ও সমাধান।',
  alternates: buildCanonicalAlternates('/papers'),
  openGraph: buildOgMetadata({
    title: 'বিগত বছরের প্রশ্নপত্র — বিসিএস, ব্যাংক ও সরকারি চাকরি',
    description:
      'বিসিএস প্রিলিমিনারি, বাংলাদেশ ব্যাংক AD, সমন্বিত ব্যাংক, প্রাইমারি ও এনটিআরসিএর যাচাই করা বিগত বছরের প্রশ্নপত্র ও সমাধান।',
    path: '/papers',
    badge: 'বিগত প্রশ্নপত্র',
  }),
};

const getPapersList = unstable_cache(
  async () => {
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
        if (!existing.preview && r.preview) existing.preview = String(r.preview);
      } else {
        dedup.set(slug, {
          slug,
          exam,
          year,
          category,
          count: r.count,
          preview: r.preview ? String(r.preview) : undefined,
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
  ['papers-index-v2'],
  { revalidate: 3600 }
);

export default async function PapersIndexPage() {
  const papers = await getPapersList().catch(() => []);
  const breadcrumb = buildBreadcrumbSchema([
    { name: 'হোম', url: '/' },
    { name: 'প্রস্তুতি', url: '/prepare' },
    { name: 'বিগত বছরের প্রশ্নপত্র', url: '/papers' },
  ]);
  const itemList = buildItemListSchema({
    name: 'বিগত বছরের প্রশ্নপত্র তালিকা',
    url: '/papers',
    items: papers.slice(0, 50).map((p) => ({
      name: formatPaperTitleBn(p.exam, p.year),
      url: `/papers/${encodeURIComponent(p.slug)}`,
    })),
  });

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1A2E2A]">
      <JsonLd data={[breadcrumb, itemList]} />
      <main className="max-w-5xl mx-auto px-4 py-8 sm:py-10 space-y-6">
        <nav aria-label="ব্রেডক্রাম্ব" className="text-xs font-bold text-[#1A2E2A]/60">
          <Link href="/" className="hover:text-[#0B5A54]">হোম</Link>
          <span className="mx-1.5">›</span>
          <Link href="/prepare" className="hover:text-[#0B5A54]">প্রস্তুতি</Link>
          <span className="mx-1.5">›</span>
          <span>বিগত বছরের প্রশ্নপত্র</span>
        </nav>

        <header className="space-y-2">
          <h1 className="text-2xl sm:text-3xl font-black text-[#1A2E2A] m-0">
            বিগত বছরের প্রশ্নপত্র (Previous Year Question Papers)
          </h1>
          <p className="text-sm text-[#1A2E2A]/75 m-0 max-w-2xl leading-relaxed">
            বিসিএস, ব্যাংক, প্রাইমারি ও সরকারি চাকরির আসল পরীক্ষার প্রশ্নপত্র ও বিস্তারিত সমাধান — পরীক্ষা বা সাল অনুযায়ী বেছে নিয়ে অনুশীলন করুন।
          </p>
        </header>

        <PapersCatalogClient papers={papers} />

        <div className="pt-4 border-t border-[#C5A880]/40 flex flex-wrap gap-3 text-xs font-bold">
          <Link href="/question-bank" className="text-[#0B5A54] hover:underline">বিষয়ভিত্তিক প্রশ্নব্যাংক →</Link>
          <Link href="/prepare" className="text-[#0B5A54] hover:underline">সব পরীক্ষার সিলেবাস →</Link>
          <Link href="/daily-10" className="text-[#0B5A54] hover:underline">আজকের Daily-10 →</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
