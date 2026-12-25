import type { Metadata } from 'next';
import Link from 'next/link';
import { formatPaperTitleBn } from '../../lib/prepare/paper-slug';
import { queryPapersCatalog } from '../../lib/prepare/papers';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema, buildItemListSchema } from '../../lib/seo/schema';
import { buildCanonicalAlternates, buildOgMetadata } from '../../lib/seo/metadata';
import PapersCatalogClient from '../../components/papers/PapersCatalogClient';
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

export default async function PapersIndexPage() {
  const initialData = await queryPapersCatalog({ page: 1, limit: 24 }).catch(() => ({
    papers: [],
    total: 0,
    page: 1,
    limit: 24,
    totalPages: 1,
    years: [],
  }));

  const breadcrumb = buildBreadcrumbSchema([
    { name: 'হোম', url: '/' },
    { name: 'প্রস্তুতি', url: '/prepare' },
    { name: 'বিগত বছরের প্রশ্নপত্র', url: '/papers' },
  ]);
  const itemList = buildItemListSchema({
    name: 'বিগত বছরের প্রশ্নপত্র তালিকা',
    url: '/papers',
    items: initialData.papers.map((p) => ({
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

        <PapersCatalogClient initialData={initialData} />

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
