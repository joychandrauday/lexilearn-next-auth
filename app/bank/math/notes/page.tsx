import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import Footer from '../../../../components/Footer';
import JsonLd from '../../../../components/seo/JsonLd';
import { buildCanonicalAlternates, buildOgMetadata } from '../../../../lib/seo/metadata';
import { buildBreadcrumbSchema } from '../../../../lib/seo/schema';
import { BANK_MATH_TOPICS, topicStats } from '../../../../lib/bank-math';
import { toBnDigits } from '../../../../lib/bn-digits';

export const metadata: Metadata = {
  title: 'ব্যাংক গণিত নোট — টপিক অনুযায়ী প্রশ্ন, উত্তর ও পরীক্ষায় আসা অঙ্ক',
  description:
    'ব্যাংক চাকরির গণিত প্রস্তুতির টপিকভিত্তিক নোট: মিশ্রণ, ক্ষেত্রফল, অনুপাত, উচ্চতা ও দূরত্ব, ট্রেন, সময় ও কাজ, নৌকা ও স্রোত — উত্তরসহ প্রশ্ন আর কোন ব্যাংক পরীক্ষায় এসেছে তার তথ্য।',
  alternates: buildCanonicalAlternates('/bank/math/notes'),
  openGraph: buildOgMetadata({
    title: 'ব্যাংক গণিত নোট — টপিক অনুযায়ী প্রশ্ন ও উত্তর',
    description: 'টপিক ধরে ব্যাংক গণিতের প্রশ্ন, উত্তর আর পরীক্ষায় আসা অঙ্ক এক জায়গায়।',
    path: '/bank/math/notes',
    badge: 'ব্যাংক গণিত নোট',
  }),
};

export default function BankMathNotesPage() {
  const total = BANK_MATH_TOPICS.reduce((acc, t) => acc + t.questions.length, 0);
  const examTagged = BANK_MATH_TOPICS.reduce((acc, t) => acc + topicStats(t).examTagged, 0);
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'হোম', url: 'https://growwithowl.com' },
    { name: 'গণিত স্টুডিও', url: 'https://growwithowl.com/math' },
    { name: 'ব্যাংক গণিত নোট', url: 'https://growwithowl.com/bank/math/notes' },
  ]);

  return (
    <>
      <JsonLd data={breadcrumbSchema} />
      <main className="mx-auto max-w-6xl px-4 py-8 sm:py-12">
        <header className="max-w-2xl">
          <h1 className="m-0 text-2xl font-black leading-snug text-slate-900 sm:text-3xl">
            ব্যাংক গণিত নোট — টপিক ধরে
          </h1>
          <p className="m-0 mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
            {toBnDigits(BANK_MATH_TOPICS.length)}টি টপিকে মোট {toBnDigits(total)}টি প্রশ্ন, যার{' '}
            {toBnDigits(examTagged)}টি সরাসরি বা সংখ্যা বদলে ব্যাংক পরীক্ষায় এসেছে। আগে নিজে চেষ্টা
            করো, তারপর উত্তর দেখো।
          </p>
        </header>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BANK_MATH_TOPICS.map((topic) => {
            const stats = topicStats(topic);
            return (
              <Link
                key={topic.slug}
                href={`/bank/math/notes/${topic.slug}`}
                className="block rounded-2xl border border-slate-200 bg-[#FFF8EC] p-5 no-underline transition hover:border-[#0F766E]"
              >
                <h2 className="m-0 text-lg font-black text-slate-900">{topic.titleBn}</h2>
                <p className="m-0 mt-1 text-sm leading-relaxed text-slate-600">{topic.desc}</p>
                <p className="m-0 mt-3 text-xs font-bold text-[#0F766E]">
                  {toBnDigits(stats.total)}টি প্রশ্ন · পরীক্ষায় আসা {toBnDigits(stats.examTagged)}টি
                </p>
              </Link>
            );
          })}
        </div>
      </main>
      <Footer />
    </>
  );
}
