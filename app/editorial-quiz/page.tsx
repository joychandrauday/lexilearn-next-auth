import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import EditorialQuizClient from '@/components/EditorialQuiz/EditorialQuizClient';
import { buildCanonicalAlternates } from '@/lib/seo/metadata';
import { connectDb } from '@/lib/db';
import EditorialQuiz from '@/lib/models/EditorialQuiz';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'সম্পাদকীয় সংখ্যা কুইজ — দৈনিক ৫ প্রশ্ন | OwlPrep',
  description:
    'সংবাদপত্র ও সম্পাদকীয়ের গুরুত্বপূর্ণ সংখ্যা ও তথ্যের উপর ভিত্তি করে প্রতিদিন ৫টি কুইজ, পরদিন সকালে উত্তর ও ব্যাখ্যাসহ আনলক।',
  alternates: buildCanonicalAlternates('/editorial-quiz'),
};

async function loadInitialQuiz() {
  try {
    await connectDb();
    const now = new Date();
    const recentDocs = (await EditorialQuiz.find({ status: 'published' })
      .select('date title unlockAt')
      .sort({ date: -1 })
      .limit(10)
      .lean()) as any[];
    const quiz: any =
      recentDocs.length > 0
        ? await EditorialQuiz.findOne({ date: recentDocs[0].date, status: 'published' }).lean()
        : null;
    if (!quiz) {
      return { serverNow: now.toISOString(), quiz: null, dates: [] };
    }
    const unlockAt = new Date(quiz.unlockAt);
    const answersUnlocked = now.getTime() >= unlockAt.getTime();
    return {
      serverNow: now.toISOString(),
      dates: recentDocs.map((d) => ({ date: d.date, title: d.title })),
      quiz: {
        date: quiz.date,
        title: quiz.title,
        sourceTitle: quiz.sourceTitle || '',
        sourceName: quiz.sourceName || '',
        sourceUrl: quiz.sourceUrl || '',
        unlockAt: unlockAt.toISOString(),
        answersUnlocked,
        questions: (quiz.questions || []).map((q: any) => ({
          id: q.id,
          question: q.question,
          options: q.options,
          ...(answersUnlocked
            ? {
                correctIndex: q.correctIndex,
                explanation: q.explanation,
                sourceStat: q.sourceStat || '',
              }
            : {}),
        })),
      },
    };
  } catch {
    return undefined;
  }
}

export default async function EditorialQuizPage() {
  const initialData = await loadInitialQuiz();
  return (
    <main className="min-h-screen bg-cream pb-16">
      <Suspense
        fallback={
          <div className="max-w-3xl mx-auto px-4 py-8">
            <div className="rounded-3xl border border-line bg-white p-6 min-h-[300px]" />
          </div>
        }
      >
        <EditorialQuizClient initialData={initialData} />
      </Suspense>
    </main>
  );
}
