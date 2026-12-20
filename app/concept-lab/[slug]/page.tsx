import React from 'react';
import type { Metadata } from 'next';
import { redirect, notFound } from 'next/navigation';
import ConceptLibrary from '../../../components/concept-lab/ConceptLibrary';
import Footer from '../../../components/Footer';
import { AUDITED_EXAM_TRICKS } from '../../../lib/exam-tricks/seed-data';
import JsonLd from '../../../components/seo/JsonLd';
import { buildArticleSchema, buildBreadcrumbSchema } from '../../../lib/seo/schema';
import { buildCanonicalAlternates } from '../../../lib/seo/metadata';
import { connectDb } from '../../../lib/db';
import ExamTrick from '../../../lib/models/ExamTrick';

interface ConceptSlugPageProps {
  params: Promise<{ slug: string }>;
}

/** Static audited concept first, then a published DB concept. */
async function findConcept(id: string): Promise<{ concept: any; checked: boolean }> {
  const seed = AUDITED_EXAM_TRICKS.find((t) => t.id === id);
  if (seed) return { concept: seed, checked: true };
  try {
    await connectDb();
    const doc = await ExamTrick.findOne({ id, status: 'published' }).lean();
    return { concept: doc, checked: true };
  } catch {
    // DB unavailable: render the library rather than a false 404.
    return { concept: null, checked: false };
  }
}

export async function generateMetadata({ params }: ConceptSlugPageProps): Promise<Metadata> {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug).replace(/^trick-/, 'concept-');
  const { concept } = await findConcept(decoded);

  if (!concept) {
    return {
      title: 'কনসেপ্ট ল্যাব',
      description: 'বিসিএস, ব্যাংক ও সরকারি চাকরির পরীক্ষার নিয়ম ও সঠিক প্রয়োগ।',
      alternates: buildCanonicalAlternates(`/concept-lab/${encodeURIComponent(decoded)}`),
    };
  }

  return {
    title: `${concept.titleBn} | কনসেপ্ট ল্যাব`,
    description: `${concept.whenToUse} সূত্র: ${concept.plain}`,
    alternates: buildCanonicalAlternates(`/concept-lab/${encodeURIComponent(concept.id)}`),
  };
}

export default async function ConceptSlugPage({ params }: ConceptSlugPageProps) {
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  if (decoded.startsWith('trick-')) {
    redirect(`/concept-lab/${encodeURIComponent(decoded.replace(/^trick-/, 'concept-'))}`);
  }

  const { concept, checked } = await findConcept(decoded);
  if (checked && !concept) notFound();

  return (
    <div className="min-h-screen bg-[#FAF8F3] flex flex-col">
      <JsonLd
        data={[
          buildBreadcrumbSchema([
            { name: 'হোম', url: '/' },
            { name: 'কনসেপ্ট ল্যাব', url: '/concept-lab' },
            { name: concept ? concept.titleBn : decoded, url: `/concept-lab/${encodeURIComponent(decoded)}` },
          ]),
          buildArticleSchema({
            headline: concept ? concept.titleBn : 'কনসেপ্ট ল্যাব',
            description: concept
              ? `${concept.whenToUse} — ${concept.plain}`
              : 'বিসিএস, ব্যাংক ও সরকারি চাকরির পরীক্ষার নিয়ম ও সঠিক প্রয়োগ।',
            url: `/concept-lab/${encodeURIComponent(decoded)}`,
          }),
        ]}
      />
      <main className="flex-1 pt-24 pb-16 px-4">
        <ConceptLibrary initialConceptSlug={decoded} />
      </main>
      <Footer />
    </div>
  );
}
