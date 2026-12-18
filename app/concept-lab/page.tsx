import React, { Suspense } from 'react';
import type { Metadata } from 'next';
import ConceptLibrary from '../../components/concept-lab/ConceptLibrary';
import Footer from '../../components/Footer';

export const metadata: Metadata = {
  title: 'কনসেপ্ট ল্যাব — নিয়ম, সঠিক প্রয়োগ ও সাধারণ ভুল | OwlPrep',
  description:
    'বিসিএস, ব্যাংক ও সরকারি চাকরির পরীক্ষার গুরুত্বপূর্ণ সূত্র, নিয়ম, প্রয়োগ ও সাধারণ ভুল এড়ানোর পূর্ণাঙ্গ কনসেপ্ট ল্যাব।',
  alternates: {
    canonical: 'https://growwithowl.com/concept-lab',
  },
};

export default function ConceptLabPage() {
  return (
    <div className="min-h-screen bg-[#FAF8F3] flex flex-col">
      <main className="flex-1 pt-24 pb-16 px-4">
        <Suspense
          fallback={
            <div className="max-w-6xl mx-auto h-96 rounded-2xl bg-stone-200/50 animate-pulse" />
          }
        >
          <ConceptLibrary />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
