import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import EditorialQuizClient from '@/components/EditorialQuiz/EditorialQuizClient';
import { buildCanonicalAlternates } from '@/lib/seo/metadata';

export const metadata: Metadata = {
  title: 'সম্পাদকীয় সংখ্যা কুইজ — দৈনিক ৫ প্রশ্ন | OwlPrep',
  description:
    'সংবাদপত্র ও সম্পাদকীয়ের গুরুত্বপূর্ণ সংখ্যা ও তথ্যের উপর ভিত্তি করে প্রতিদিন ৫টি কুইজ, পরদিন সকালে উত্তর ও ব্যাখ্যাসহ আনলক।',
  alternates: buildCanonicalAlternates('/editorial-quiz'),
};

export default function EditorialQuizPage() {
  return (
    <main className="min-h-screen bg-cream pb-16">
      <Suspense
        fallback={
          <div className="max-w-3xl mx-auto px-4 py-8">
            <div className="rounded-3xl border border-line bg-white p-6 min-h-[300px] animate-pulse" />
          </div>
        }
      >
        <EditorialQuizClient />
      </Suspense>
    </main>
  );
}
