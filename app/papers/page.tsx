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
        $group: {
          _id: { exam: '$exam', year: '$year', category: '$category' },
          count: { $sum: 1 },
        },
      },
      { $match: { count: { $gte: 1 } } },
      { $sort: { '_id.year': -1, count: -1 } },
    ]);

    const dedup = new Map<
      string,
      { slug: string; exam: string; year: number | null; category: string | null; count: number }
    >();
    for (const r of rows as any[]) {
      const exam = String(r._id?.exam || '').trim();
      const year = typeof r._id?.year === 'number' ? r._id.year : null;
      const category = r._id?.category || null;
      if (!exam) continue;
      const slug = buildPaperSlug(exam, year);
      const existing = dedup.get(slug);
      if (existing) {
        existing.count += r.count;
      } else {
        dedup.set(slug, { slug, exam, year, category, count: r.count });
      }
    }
    return Array.from(dedup.values());
  },
  ['papers-index-v1'],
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
            বিসিএস, ব্যাংক, প্রাইমারি ও সরকারি চাকরির মূল পরীক্ষার প্রশ্নপত্র ও ব্যাখ্যা — প্রতিটি প্রশ্ন দুইটি সূত্রের সাথে মিলিয়ে যাচাই করা (cross-checked)।
          </p>
        </header>

        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {papers.map((p) => (
            <Link
              key={p.slug}
              href={`/papers/${encodeURIComponent(p.slug)}`}
              className="block bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/60 p-4 no-underline hover:border-[#0B5A54] transition"
            >
              <h2 className="text-sm sm:text-base font-black text-[#1A2E2A] m-0 leading-snug">
                {formatPaperTitleBn(p.exam, p.year)}
              </h2>
              <p className="text-xs font-bold text-[#0B5A54] m-0 mt-2">
                {toBnDigits(p.count)}টি যাচাই করা প্রশ্ন →
              </p>
            </Link>
          ))}
        </section>

        <div className="pt-4 border-t border-[#C5A880]/40 flex flex-wrap gap-3 text-xs font-bold">
          <Link href="/question-bank" className="text-[#0B5A54] hover:underline">বিষয়ভিত্তিক প্রশ্নব্যাংক →</Link>
          <Link href="/prepare" className="text-[#0B5A54] hover:underline">সব পরীক্ষার সিলেবাস →</Link>
          <Link href="/methodology" className="text-[#0B5A54] hover:underline">প্রশ্ন যাচাই পদ্ধতি →</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
