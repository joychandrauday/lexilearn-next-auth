import React from 'react';
import type { Metadata } from 'next';
import WeeklyWrittenClient from '@/components/FocusWriting/WeeklyWrittenClient';
import { buildCanonicalAlternates } from '@/lib/seo/metadata';
import { connectDb } from '@/lib/db';
import WeeklyWrittenPrompt from '@/lib/models/WeeklyWrittenPrompt';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'সাপ্তাহিক লিখিত অনুশীলন — ফোকাস রাইটিং | OwlPrep',
  description:
    'সাপ্তাহিক ফোকাস রাইটিং টপিকে টাইমারসহ লিখিত অনুশীলন করুন এবং জমাদানের পর মডেল উত্তর ও সেলফ-চেক রুব্রিক দেখুন।',
  alternates: buildCanonicalAlternates('/focus-writing/weekly'),
};

async function loadInitialPrompt() {
  try {
    await connectDb();
    const prompt: any = await WeeklyWrittenPrompt.findOne({ status: 'published' })
      .sort({ weekKey: -1 })
      .lean();
    if (!prompt) return { prompt: null };
    return {
      prompt: {
        id: String(prompt._id),
        weekKey: prompt.weekKey,
        title: prompt.title,
        promptBn: prompt.promptBn,
        examTrack: prompt.examTrack,
        durationMinutes: prompt.durationMinutes,
        wordTarget: prompt.wordTarget,
        rubricItems: prompt.rubricItems || [],
        modelAnswer: null,
      },
    };
  } catch {
    return undefined;
  }
}

export default async function WeeklyWrittenPage() {
  const initialData = await loadInitialPrompt();
  return (
    <main className="min-h-screen bg-cream pb-16">
      <WeeklyWrittenClient initialData={initialData} />
    </main>
  );
}
