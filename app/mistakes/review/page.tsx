import React from 'react';
import type { Metadata } from 'next';
import MistakeReviewClient from '@/components/Mistakes/MistakeReviewClient';
import { buildCanonicalAlternates } from '@/lib/seo/metadata';

export const metadata: Metadata = {
  title: 'ভুলের রিভিশন সেশন | OwlPrep',
  description: 'আগে ভুল করা প্রশ্নগুলো পুনরায় অনুশীলন করে পাকা করে নিন।',
  alternates: buildCanonicalAlternates('/mistakes/review'),
  robots: { index: false, follow: false },
};

export default function MistakeReviewPage() {
  return (
    <main className="min-h-screen bg-cream pb-16">
      <MistakeReviewClient />
    </main>
  );
}
