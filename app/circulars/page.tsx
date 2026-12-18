import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarOutlined, CheckCircleOutlined, LinkOutlined } from '@ant-design/icons';
import { connectDb } from '../../lib/db';
import Circular from '../../lib/models/Circular';
import {
  CIRCULAR_CATEGORY_LABEL_BN,
  CIRCULAR_STATUS_LABEL_BN,
  bnDate,
  closeExpiredCirculars,
  daysLeftFrom,
} from '../../lib/circulars';
import { toBnDigits } from '../../lib/bn-digits';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema, buildFaqSchema } from '../../lib/seo/schema';
import { buildCanonicalAlternates, buildOgMetadata } from '../../lib/seo/metadata';
import Footer from '../../components/Footer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'সার্কুলার ও শেষ তারিখ',
  description:
    'সরকারি ও ব্যাংকের চলমান সার্কুলার, আবেদনের শেষ তারিখ ও পরীক্ষার তারিখ — সূত্রসহ যাচাই করা, প্রতিদিন আপডেট।',
  alternates: buildCanonicalAlternates('/circulars'),
  openGraph: buildOgMetadata({
    title: 'সার্কুলার ও শেষ তারিখ',
    description:
      'সরকারি ও ব্যাংকের চলমান সার্কুলার, আবেদনের শেষ তারিখ ও পরীক্ষার তারিখ — সূত্রসহ যাচাই করা, প্রতিদিন আপডেট।',
    path: '/circulars',
    badge: 'চাকরির সার্কুলার',
  }),
};

function daysChip(days: number | null) {
  if (days === null) return null;
  const style =
    days <= 3
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : days <= 7
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200';
  return (
    <span className={`text-[10px] font-black border rounded-full px-2 py-0.5 ${style}`}>
      {days === 0 ? 'আজ শেষ দিন!' : `${toBnDigits(days)} দিন বাকি`}
    </span>
  );
}

export default async function CircularsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category = 'all' } = await searchParams;
  await connectDb();
  await closeExpiredCirculars();

  const allOpenDocs = await Circular.find({ status: { $in: ['open', 'exam'] } }).lean();
  const categoryCounts: Record<string, number> = { all: allOpenDocs.length };
  for (const d of allOpenDocs as any[]) {
    if (d.category) {
      categoryCounts[d.category] = (categoryCounts[d.category] || 0) + 1;
    }
  }

  const filter: any = { status: { $in: ['open', 'exam'] } };
  if (category !== 'all') filter.category = category;

  const docs = await Circular.find(filter).lean();
  const circulars = (docs as any[])
    .map((d) => ({ ...d, daysLeft: daysLeftFrom(d.deadline), examDaysLeft: daysLeftFrom(d.examDate) }))
    .sort((a, b) => {
      const da = a.deadline ? new Date(a.deadline).getTime() : Infinity;
      const dbb = b.deadline ? new Date(b.deadline).getTime() : Infinity;
      return da - dbb;
    });

  const activeFilterEntries = Object.entries(CIRCULAR_CATEGORY_LABEL_BN).filter(
    ([key]) => (categoryCounts[key] || 0) > 0
  );

  const faqs = [
    {
      question: 'OwlPrep সার্কুলার তালিকা কীভাবে যাচাই করা হয়?',
      answer: 'প্রতিটি সার্কুলার মূল নিয়োগকারী প্রতিষ্ঠানের বিজ্ঞপ্তি দেখে যাচাই করা হয় এবং পাশে মূল সূত্রের লিংক ও শেষ যাচাইয়ের তারিখ দেওয়া থাকে।',
    },
    {
      question: 'সার্কুলারের আবেদনের শেষ তারিখ পার হলে কী হয়?',
      answer: 'আবেদনের সময়সীমা শেষ হলে সার্কুলারটি স্বয়ংক্রিয়ভাবে বন্ধ তালিকাভুক্ত হয়, যাতে বিভ্রান্তিকর পুরনো ডেডলাইন না দেখায়।',
    },
  ];
  const breadcrumb = buildBreadcrumbSchema([
    { name: 'হোম', url: '/' },
    { name: 'সার্কুলার ও শেষ তারিখ', url: '/circulars' },
  ]);

  return (
    <div className="min-h-screen bg-[#FAF8F3] pb-20">
      <JsonLd data={[breadcrumb, buildFaqSchema(faqs)]} />
      <section className="bg-[#FFF9EE] border-b border-[#C5A880]/40 pt-6 pb-6 px-4">
        <div className="max-w-3xl mx-auto">
          <h1 className="text-xl sm:text-2xl font-black text-[#1A2E2A] m-0 tracking-tight">
            সার্কুলার ও শেষ তারিখ
          </h1>
          <p className="text-[#1A2E2A]/75 text-xs sm:text-sm m-0 mt-1.5 leading-relaxed">
            বিসিএস, ব্যাংক, প্রাইমারি, এনটিআরসিএ ও অন্যান্য সরকারি চাকরির চলমান সার্কুলার।
            প্রতিটি তারিখের পাশে সূত্রের লিংক আর শেষ যাচাইয়ের তারিখ দেওয়া আছে।
          </p>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 mt-5 space-y-4">
        {/* category filter — only show when >1 active category has circulars */}
        {activeFilterEntries.length > 1 ? (
        <div className="bg-white rounded-2xl border border-[#C5A880]/50 shadow-sm p-2 flex flex-wrap gap-1.5">
          {[{ key: 'all', label: 'সব' }, ...activeFilterEntries.map(([key, label]) => ({ key, label }))].map(
            (c) => {
              const active = category === c.key;
              const cnt = categoryCounts[c.key] || 0;
              return (
                <Link
                  key={c.key}
                  href={c.key === 'all' ? '/circulars' : `/circulars?category=${c.key}`}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
                    active ? 'bg-[#0B5A54] text-[#FFF9EE]' : 'text-[#1A2E2A]/80 hover:bg-[#FAF8F3]'
                  }`}
                >
                  {c.label} ({toBnDigits(cnt)})
                </Link>
              );
            }
          )}
        </div>
        ) : null}

        {circulars.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 px-5 py-5">
            <p className="text-sm font-bold text-gray-800 m-0">
              এখন কোনো যাচাই করা সার্কুলার নেই
            </p>
            <p className="text-xs text-gray-500 mt-1 mb-0 leading-relaxed">
              নতুন সার্কুলার এলে এখানে সূত্রসহ যোগ হবে।
            </p>
            <Link
              href="/today"
              className="inline-flex items-center gap-1 mt-3 text-xs font-black text-[#0B5A54] hover:underline"
            >
              আজকের দিন দেখুন →
            </Link>
          </div>
        ) : (
          <ul className="space-y-3 list-none p-0 m-0">
            {circulars.map((c) => (
              <li key={String(c._id)}>
                <article className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-xs space-y-2">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h2 className="text-sm sm:text-base font-black text-gray-900 m-0 leading-snug">
                        <Link
                          href={`/circulars/${String(c._id)}`}
                          className="text-gray-900 hover:text-[#0B5A54] no-underline hover:underline"
                        >
                          {c.titleBn}
                        </Link>
                      </h2>
                      <p className="text-[11px] text-gray-500 m-0 mt-0.5 font-semibold">
                        {c.organisation}
                        {c.posts ? ` · ${c.posts}` : ''}
                      </p>
                    </div>
                    <span className="text-[10px] font-black bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-full px-2 py-0.5">
                      {CIRCULAR_CATEGORY_LABEL_BN[c.category] || c.category}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {c.deadline ? (
                      <span className="text-[11px] font-bold text-gray-700 flex items-center gap-1">
                        <CalendarOutlined /> আবেদনের শেষ: {bnDate(c.deadline)}
                      </span>
                    ) : null}
                    {daysChip(c.daysLeft)}
                    {c.examDate ? (
                      <span className="text-[11px] font-bold text-[#0B5A54] bg-[#FFF9EE] border border-[#C5A880]/60 rounded-full px-2 py-0.5">
                        পরীক্ষা: {bnDate(c.examDate)}
                        {c.examDaysLeft !== null ? ` · ${toBnDigits(c.examDaysLeft)} দিন` : ''}
                      </span>
                    ) : null}
                    {c.status !== 'open' ? (
                      <span className="text-[10px] font-black bg-slate-100 text-slate-600 rounded-full px-2 py-0.5">
                        {CIRCULAR_STATUS_LABEL_BN[c.status] || c.status}
                      </span>
                    ) : null}
                  </div>

                  {c.noteBn ? (
                    <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-100 rounded-lg px-2.5 py-1.5 m-0">
                      📌 {c.noteBn}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-gray-100">
                    <div className="flex items-center gap-3">
                      <Link
                        href={`/circulars/${String(c._id)}`}
                        className="text-[11px] font-bold text-[#0B5A54] hover:underline"
                      >
                        বিস্তারিত ও প্রস্তুতি →
                      </Link>
                      <a
                        href={c.sourceUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] font-bold text-emerald-800 hover:underline flex items-center gap-1"
                      >
                        <LinkOutlined /> সূত্র: {c.sourceName}
                      </a>
                    </div>
                    <span className="text-[10px] text-gray-400 font-semibold flex items-center gap-1">
                      <CheckCircleOutlined className="text-emerald-600" /> শেষ যাচাই:{' '}
                      {bnDate(c.lastCheckedAt)}
                    </span>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        )}
      </div>
      <Footer />
    </div>
  );
}
