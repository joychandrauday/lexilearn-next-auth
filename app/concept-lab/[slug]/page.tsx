import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import ConceptLibrary from '../../../components/concept-lab/ConceptLibrary';
import Footer from '../../../components/Footer';
import { AUDITED_EXAM_TRICKS } from '../../../lib/exam-tricks/seed-data';

interface ConceptSlugPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: ConceptSlugPageProps): Promise<Metadata> {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug).replace(/^trick-/, 'concept-');
  const concept = AUDITED_EXAM_TRICKS.find((t) => t.id === decoded);

  if (!concept) {
    return {
      title: 'কনসেপ্ট ল্যাব',
      description: 'বিসিএস, ব্যাংক ও সরকারি চাকরির পরীক্ষার নিয়ম ও সঠিক প্রয়োগ।',
      alternates: {
        canonical: `https://growwithowl.com/concept-lab/${encodeURIComponent(decoded)}`,
      },
    };
  }

  return {
    title: `${concept.titleBn} | কনসেপ্ট ল্যাব`,
    description: `${concept.whenToUse} সূত্র: ${concept.plain}`,
    alternates: {
      canonical: `https://growwithowl.com/concept-lab/${encodeURIComponent(concept.id)}`,
    },
  };
}

export default async function ConceptSlugPage({ params }: ConceptSlugPageProps) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  if (decoded.startsWith('trick-')) {
    redirect(`/concept-lab/${encodeURIComponent(decoded.replace(/^trick-/, 'concept-'))}`);
  }

  return (
    <div className="min-h-screen bg-[#FAF8F3] flex flex-col">
      <main className="flex-1 pt-24 pb-16 px-4">
        <Suspense
          fallback={
            <div className="max-w-6xl mx-auto h-96 rounded-2xl bg-stone-200/50 animate-pulse" />
          }
        >
          <ConceptLibrary initialConceptSlug={decoded} />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
