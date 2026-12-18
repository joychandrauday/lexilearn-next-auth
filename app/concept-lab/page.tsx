import React from 'react';
import type { Metadata } from 'next';
import ConceptLibrary from '../../components/concept-lab/ConceptLibrary';
import Footer from '../../components/Footer';
import { connectDb } from '../../lib/db';
import ExamTrick from '../../lib/models/ExamTrick';
import {
  ExamTrickDTO,
  getDailyFeaturedIndex,
  getDhakaDateStr,
  validatePublicTrick,
} from '../../lib/exam-tricks/helpers';
import { AUDITED_EXAM_TRICKS } from '../../lib/exam-tricks/seed-data';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema, buildItemListSchema } from '../../lib/seo/schema';
import { buildCanonicalAlternates, buildOgMetadata } from '../../lib/seo/metadata';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'কনসেপ্ট ল্যাব — নিয়ম, সঠিক প্রয়োগ ও সাধারণ ভুল',
  description:
    'বিসিএস, ব্যাংক ও সরকারি চাকরির পরীক্ষার গুরুত্বপূর্ণ সূত্র, নিয়ম, প্রয়োগ ও সাধারণ ভুল এড়ানোর পূর্ণাঙ্গ কনসেপ্ট ল্যাব।',
  alternates: buildCanonicalAlternates('/concept-lab'),
  openGraph: buildOgMetadata({
    title: 'কনসেপ্ট ল্যাব — নিয়ম, সঠিক প্রয়োগ ও সাধারণ ভুল',
    description:
      'বিসিএস, ব্যাংক ও সরকারি চাকরির পরীক্ষার গুরুত্বপূর্ণ সূত্র, নিয়ম, প্রয়োগ ও সাধারণ ভুল এড়ানোর পূর্ণাঙ্গ কনসেপ্ট ল্যাব।',
    path: '/concept-lab',
    badge: 'কনসেপ্ট ল্যাব',
  }),
};

async function loadInitialConcepts(): Promise<{
  concepts: ExamTrickDTO[];
  dailyId: string;
  dateStr: string;
}> {
  const dateStr = getDhakaDateStr();
  try {
    await connectDb();
    const docs = await ExamTrick.find({
      status: 'published',
      publishDate: { $lte: dateStr },
    })
      .sort({ publishDate: -1, createdAt: 1 })
      .lean();

    const sanitized: ExamTrickDTO[] = [];
    for (const d of docs) {
      const valid = validatePublicTrick({
        id: d.id,
        titleBn: d.titleBn,
        titleEn: d.titleEn,
        subject: d.subject,
        examTags: d.examTags,
        practice: d.practice,
        latex: d.latex,
        plain: d.plain,
        whenToUse: d.whenToUse,
        example: d.example,
        trap: d.trap,
        hookQuestion: d.hookQuestion,
        options: d.options,
        correctIndex: d.correctIndex,
        whyLine: d.whyLine,
        trapLine: d.trapLine,
        repeatVerified: Boolean(d.repeatVerified),
        redirectUrl: d.redirectUrl,
        status: d.status,
        publishDate: d.publishDate,
        source: d.source,
        updatedAt: d.updatedAt ? new Date(d.updatedAt).toISOString() : undefined,
      });
      if (valid) sanitized.push(valid);
    }
    const pool = sanitized.length > 0 ? sanitized : AUDITED_EXAM_TRICKS;
    const featuredIdx = getDailyFeaturedIndex(pool.length, dateStr);
    return {
      concepts: pool,
      dailyId: pool[featuredIdx]?.id || pool[0].id,
      dateStr,
    };
  } catch {
    const featuredIdx = getDailyFeaturedIndex(AUDITED_EXAM_TRICKS.length, dateStr);
    return {
      concepts: AUDITED_EXAM_TRICKS,
      dailyId: AUDITED_EXAM_TRICKS[featuredIdx]?.id || AUDITED_EXAM_TRICKS[0].id,
      dateStr,
    };
  }
}

export default async function ConceptLabPage({
  searchParams,
}: {
  searchParams: Promise<{ concept?: string; trick?: string; pendingSave?: string }>;
}) {
  const [{ concept, trick, pendingSave }, { concepts, dailyId, dateStr }] = await Promise.all([
    searchParams,
    loadInitialConcepts(),
  ]);

  return (
    <div className="min-h-screen bg-[#FAF8F3] flex flex-col">
      <JsonLd
        data={[
          buildBreadcrumbSchema([
            { name: 'হোম', url: '/' },
            { name: 'কনসেপ্ট ল্যাব', url: '/concept-lab' },
          ]),
          buildItemListSchema({
            name: 'কনসেপ্ট ল্যাব — পরীক্ষার গুরুত্বপূর্ণ নিয়ম ও প্রয়োগ',
            url: '/concept-lab',
            items: concepts.slice(0, 30).map((c) => ({
              name: c.titleBn,
              url: `/concept-lab/${encodeURIComponent(c.id)}`,
            })),
          }),
        ]}
      />
      <main className="flex-1 pt-24 pb-16 px-4">
        <ConceptLibrary
          initialConceptSlug={concept || trick}
          pendingSaveSlug={pendingSave}
          initialConcepts={concepts}
          initialDailyId={dailyId}
          initialDate={dateStr}
        />
      </main>
      <Footer />
    </div>
  );
}
