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
