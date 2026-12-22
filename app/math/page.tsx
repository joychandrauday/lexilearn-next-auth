import React from 'react';
import type { Metadata } from 'next';
import MathStudioClient from '../../components/math/MathStudioClient';
import Footer from '../../components/Footer';
import JsonLd from '../../components/seo/JsonLd';
import { buildCanonicalAlternates, buildOgMetadata } from '../../lib/seo/metadata';
import { buildBreadcrumbSchema } from '../../lib/seo/schema';
import { queryMathProblems, StreamCountsMap } from '../../lib/math/get-math-initial-data';
import { PROBLEMS, FORMULA_VAULTS } from '../../lib/math/math-data';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'ব্যাংক ও বিসিএস গণিত প্রস্তুতি — শর্টকাট, লিখিত সমাধান ও সূত্র',
  description:
    'বাংলাদেশ ব্যাংক, বিসিএস ও প্রাইমারি পরীক্ষার গণিত শর্টকাট, ধাপভিত্তিক লিখিত সমাধান, স্পিড ড্রিল ও সূত্র ভল্ট। ক্যালকুলেটর ছাড়া দ্রুত অঙ্ক সমাধানের অনুশীলন।',
  alternates: buildCanonicalAlternates('/math'),
  openGraph: buildOgMetadata({
    title: 'ব্যাংক ও বিসিএস গণিত প্রস্তুতি — শর্টকাট, লিখিত সমাধান ও সূত্র',
    description:
      'বাংলাদেশ ব্যাংক, বিসিএস ও প্রাইমারি পরীক্ষার গণিত শর্টকাট, ধাপভিত্তিক লিখিত সমাধান ও সূত্র ভল্ট।',
    path: '/math',
    badge: 'গণিত স্টুডিও',
  }),
};

function buildFallbackData() {
  const bankMcq = PROBLEMS.filter(
    (p) => p.stream === 'bank' && (p.tier === 'preli_mcq' || p.tier === 'both')
  );
  const streamCounts: StreamCountsMap = {
    bank: {
      total: PROBLEMS.filter((p) => p.stream === 'bank').length,
      mcq: bankMcq.length,
      written: PROBLEMS.filter(
        (p) => p.stream === 'bank' && (p.tier === 'written' || p.tier === 'both')
      ).length,
      formulas: FORMULA_VAULTS.filter((v) => v.stream === 'bank').reduce(
        (acc, v) => acc + v.formulas.length,
        0
      ),
    },
    bcs: {
      total: PROBLEMS.filter((p) => p.stream === 'bcs').length,
      mcq: PROBLEMS.filter(
        (p) => p.stream === 'bcs' && (p.tier === 'preli_mcq' || p.tier === 'both')
      ).length,
      written: PROBLEMS.filter(
        (p) => p.stream === 'bcs' && (p.tier === 'written' || p.tier === 'both')
      ).length,
      formulas: FORMULA_VAULTS.filter((v) => v.stream === 'bcs').reduce(
        (acc, v) => acc + v.formulas.length,
        0
      ),
    },
    primary_ntrca: {
      total: PROBLEMS.filter((p) => p.stream === 'primary_ntrca').length,
      mcq: PROBLEMS.filter(
        (p) => p.stream === 'primary_ntrca' && (p.tier === 'preli_mcq' || p.tier === 'both')
      ).length,
      written: PROBLEMS.filter(
        (p) => p.stream === 'primary_ntrca' && (p.tier === 'written' || p.tier === 'both')
      ).length,
      formulas: FORMULA_VAULTS.filter((v) => v.stream === 'primary_ntrca').reduce(
        (acc, v) => acc + v.formulas.length,
        0
      ),
    },
  };

  const topicCounts: Record<string, number> = {};
  for (const p of bankMcq) {
    topicCounts[p.topic] = (topicCounts[p.topic] || 0) + 1;
  }

  return {
    questions: bankMcq.slice(0, 8).map((p, idx) => ({ ...p, _id: `fallback_${idx}` })),
    total: bankMcq.length,
    streamCounts,
    topicCounts,
  };
}

export default async function MathPreparationPage() {
  let initialData: {
    questions: any[];
    total: number;
    streamCounts: StreamCountsMap;
    topicCounts: Record<string, number>;
  };

  try {
    const res = await queryMathProblems({
      stream: 'bank',
      tier: 'preli_mcq',
      page: 1,
      limit: 8,
    });
    initialData = {
      questions: res.questions,
      total: res.total,
      streamCounts: res.streamCounts,
      topicCounts: res.topicCounts,
    };
  } catch {
    initialData = buildFallbackData();
  }

  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'হোম', url: 'https://growwithowl.com' },
    { name: 'গণিত স্টুডিও', url: 'https://growwithowl.com/math' },
  ]);

  return (
    <>
      <JsonLd data={breadcrumbSchema} />
      <div className="mx-auto max-w-6xl px-4 pt-6">
        <a
          href="/bank/math/notes"
          className="block rounded-2xl border border-[#C5A880] bg-[#FFF8EC] p-4 no-underline transition hover:border-[#0F766E] sm:p-5"
        >
          <span className="text-base font-black text-slate-900 sm:text-lg">
            ব্যাংক গণিত নোট — টপিক ধরে প্রশ্ন ও উত্তর
          </span>
          <span className="mt-1 block text-sm leading-relaxed text-slate-600">
            মিশ্রণ, ক্ষেত্রফল, অনুপাত, ট্রেন, সময় ও কাজসহ ৭টি টপিকে ৩৩৪টি প্রশ্ন — কোনটা কোন ব্যাংক
            পরীক্ষায় এসেছে, সেটাসহ।
          </span>
        </a>
      </div>
      <MathStudioClient
        initialQuestions={initialData.questions}
        initialTotal={initialData.total}
        initialStreamCounts={initialData.streamCounts}
        initialTopicCounts={initialData.topicCounts}
      />
      <Footer />
    </>
  );
}
