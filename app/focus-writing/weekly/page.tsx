import React from 'react';
import type { Metadata } from 'next';
import WeeklyWrittenClient from '@/components/FocusWriting/WeeklyWrittenClient';
import { buildCanonicalAlternates } from '@/lib/seo/metadata';

export const metadata: Metadata = {
  title: 'সাপ্তাহিক লিখিত অনুশীলন — ফোকাস রাইটিং | OwlPrep',
  description:
    'সাপ্তাহিক ফোকাস রাইটিং টপিকে টাইমারসহ লিখিত অনুশীলন করুন এবং জমাদানের পর মডেল উত্তর ও সেলফ-চেক রুব্রিক দেখুন।',
  alternates: buildCanonicalAlternates('/focus-writing/weekly'),
};

export default function WeeklyWrittenPage() {
  return (
    <main className="min-h-screen bg-cream pb-16">
      <WeeklyWrittenClient />
    </main>
  );
}
