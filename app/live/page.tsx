import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import LiveMockClient from '@/components/Live/LiveMockClient';
import { buildCanonicalAlternates } from '@/lib/seo/metadata';
import { connectDb } from '@/lib/db';
import LiveMock from '@/lib/models/LiveMock';
import LiveMockAttempt from '@/lib/models/LiveMockAttempt';
import { resolveTrackLabelBn } from '@/lib/live-mock';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'আজকের পরীক্ষা — লাইভ মক টেস্ট | OwlPrep',
  description:
    'নির্ধারিত সময়ে ২০টি যাচাইকৃত প্রশ্নে লাইভ মক টেস্ট দিন, তাৎক্ষণিক ব্যাখ্যাসহ ফলাফল ও মেরিট লিস্ট দেখুন।',
  alternates: buildCanonicalAlternates('/live'),
};

async function loadInitialLive() {
  try {
    await connectDb();
    const now = new Date();
    let featured: any = await LiveMock.findOne({ status: 'published', endsAt: { $gt: now } })
      .sort({ startsAt: 1 })
      .lean();
    if (!featured) {
      featured = await LiveMock.findOne({ status: 'published', endsAt: { $lte: now } })
        .sort({ startsAt: -1 })
        .lean();
    }
    const joinedCount = featured
      ? await LiveMockAttempt.countDocuments({ mockId: featured._id })
      : 0;

    return {
      serverNow: now.toISOString(),
      featured: featured
        ? {
            id: String(featured._id),
            slug: featured.slug,
            title: featured.title,
            examTrack: featured.examTrack,
            trackLabelBn: resolveTrackLabelBn(featured.examTrack),
            scheduledDate: featured.scheduledDate,
            scheduledTime: featured.scheduledTime,
            startsAt: new Date(featured.startsAt).toISOString(),
            endsAt: new Date(featured.endsAt).toISOString(),
            durationMinutes: featured.durationMinutes,
            negativeMark: featured.negativeMark,
            questionCount: Array.isArray(featured.questionIds) ? featured.questionIds.length : 20,
            joinedCount,
          }
        : null,
    };
  } catch {
    return undefined;
  }
}

export default async function LiveExamPage() {
  const initialData = await loadInitialLive();
  return (
    <main className="min-h-screen bg-cream pb-16">
      <Suspense
        fallback={
          <div className="max-w-4xl mx-auto px-4 py-8">
            <div className="rounded-3xl border border-line bg-white p-6 min-h-[320px]" />
          </div>
        }
      >
        <LiveMockClient initialData={initialData} />
      </Suspense>
    </main>
  );
}
