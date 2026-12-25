import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import LiveMockClient from '@/components/Live/LiveMockClient';
import { buildCanonicalAlternates } from '@/lib/seo/metadata';

export const metadata: Metadata = {
  title: 'আজকের পরীক্ষা — লাইভ মক টেস্ট | OwlPrep',
  description:
    'নির্ধারিত সময়ে ২০টি যাচাইকৃত প্রশ্নে লাইভ মক টেস্ট দিন, তাৎক্ষণিক ব্যাখ্যাসহ ফলাফল ও মেরিট লিস্ট দেখুন।',
  alternates: buildCanonicalAlternates('/live'),
};

export default function LiveExamPage() {
  return (
    <main className="min-h-screen bg-cream pb-16">
      <Suspense
        fallback={
          <div className="max-w-4xl mx-auto px-4 py-8">
            <div className="rounded-3xl border border-line bg-white p-6 min-h-[320px] animate-pulse" />
          </div>
        }
      >
        <LiveMockClient />
      </Suspense>
    </main>
  );
}
