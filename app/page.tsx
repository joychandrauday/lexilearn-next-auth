import React from 'react';
import Link from 'next/link';
import { CheckCircle2, MessageSquare } from 'lucide-react';
import CircularsStrip from '../components/CircularsStrip';
import Footer from '../components/Footer';
import HeroExamBanner from '../components/Home/HeroExamBanner';
import LandingResourceHub from '../components/Home/LandingResourceHub';
import DynamicExamTeaser from '../components/DynamicExamTeaser';
import {
  LazyFeedbackRequestForm,
  LazyRetentionStrip,
  LazySampleStudyDesk,
} from '../components/Home/BelowFoldLazy';
import { getPublicCirculars } from '../lib/circulars';
import { pickDiverseSliderConcepts } from '../lib/exam-tricks/helpers';
import { getPublicExamTricks } from '../lib/exam-tricks/queries';

export const revalidate = 300;

export default async function LandingPage() {
  const [rawCirculars, rawExamTricks] = await Promise.all([
    getPublicCirculars({ limit: 3 }).catch(() => []),
    getPublicExamTricks().catch(() => undefined),
  ]);

  const circulars = rawCirculars.map((c: any) => ({
    _id: String(c._id),
    organisation: c.organisation,
    titleBn: c.titleBn,
    daysLeft: c.daysLeft,
  }));

  const examTricks = rawExamTricks
    ? {
        date: rawExamTricks.date,
        featuredId: rawExamTricks.featuredId,
        totalCount: rawExamTricks.totalCount,
        activeSubjectCount: rawExamTricks.activeSubjectCount,
        concepts: pickDiverseSliderConcepts(
          rawExamTricks.concepts,
          rawExamTricks.featuredId,
          5
        ),
      }
    : undefined;

  return (
    <div className="min-h-screen bg-[#FAF8F3] font-sans text-[#1A2E2A] selection:bg-[#0B5A54] selection:text-[#FFF9EE] relative">
      {/* 1. HERO BANNER */}
      <HeroExamBanner />

      {/* 2. TODAY CONCEPT */}
      <section aria-label="আজকের কনসেপ্ট" className="bg-[#08443F] py-10 px-4 border-b border-[#C5A880]/40">
        <div className="max-w-6xl mx-auto">
          <DynamicExamTeaser initialData={examTricks} />
        </div>
      </section>

      {/* 3. CIRCULARS & DEADLINES */}
      <CircularsStrip initialItems={circulars} />

      {/* 4. EXAM TRACKS, QUESTION BANK & NOTES */}
      <div id="exam-tracks">
        <LandingResourceHub />
      </div>

      {/* Authenticated daily retention loop: only loaded when logged in */}
      <LazyRetentionStrip />

      {/* 5. SAMPLE STUDY DESK (lazy-loaded near viewport) */}
      <LazySampleStudyDesk />

      {/* 6. FEEDBACK REQUEST */}
      <section className="border-b border-[#C5A880]/40 bg-[#FAF8F3] py-12 md:py-16">
        <div className="mx-auto grid max-w-6xl items-start gap-8 px-4 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="relative">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0B5A54] text-[#FFF9EE] shadow-sm">
                <MessageSquare className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-black uppercase tracking-wider text-[#0B5A54]">আপনার মতামত</span>
            </div>
            <h2 className="mt-3 text-2xl font-black leading-tight text-[#1A2E2A] sm:text-3xl">
              কী দরকার, কী আটকে রাখছে?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#1A2E2A]/75">
              নতুন ফিচার, রিসোর্স, বাগ বা যেকোনো পরামর্শ লিখে পাঠান। প্রতিটি অনুরোধ অ্যাডমিন
              প্যানেলে যায়, আর আপনি <Link href="/feedback" className="font-bold text-[#0B5A54] underline">/feedback</Link>-এ
              স্ট্যাটাস ও উত্তর দেখতে পাবেন।
            </p>
            <ul className="mt-5 list-none space-y-2.5 p-0 text-sm text-[#1A2E2A]/80">
              {[
                'প্রতিটি অনুরোধ পড়া হয় — কোনোটা হারিয়ে যায় না',
                'স্ট্যাটাস: নতুন → পর্যালোচনায় → পরিকল্পিত → কাজ চলছে → সম্পন্ন',
                'সম্পন্ন হলে ইন-অ্যাপ নোটিফিকেশন ও ইমেইল পাবেন',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0B5A54]" aria-hidden="true" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 rounded-2xl border border-[#C5A880]/50 bg-[#FFF9EE] px-4 py-3 text-[11px] leading-relaxed text-[#1A2E2A]/70">
              গেস্ট হিসেবে লিখে রাখতে পারেন — পাঠানোর সময় শুধু লগইন লাগবে, লেখা হারাবে না।
            </p>
          </div>
          <LazyFeedbackRequestForm />
        </div>
      </section>

      {/* 10. DETAILED COMPREHENSIVE FOOTER */}
      <Footer />
    </div>
  );
}
