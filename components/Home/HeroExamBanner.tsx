'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookmarkCheck,
  Brain,
  CheckCircle2,
  Clock,
  Compass,
  GraduationCap,
  History,
  LayoutGrid,
  ShieldCheck,
  Target,
} from 'lucide-react';
import { PlayCircleFilled } from '@ant-design/icons';
import DynamicExamTeaser from '../DynamicExamTeaser';
import {
  CANONICAL_EXAMS,
  CanonicalExamId,
  DEFAULT_CANONICAL_EXAM,
  getCanonicalExam,
  getStoredDesiredExamId,
  setStoredDesiredExamId,
} from '../../lib/config/exams';
import {
  getLastActivity,
  LastActivityRecord,
  recordLastActivity,
} from '../../lib/utils/activity-tracker';

interface HeroExamBannerProps {
  onExamChange?: (habitTab: 'bcs' | 'bank' | 'primary', examId: CanonicalExamId) => void;
}

export default function HeroExamBanner({ onExamChange }: HeroExamBannerProps) {
  const [selectedId, setSelectedId] = useState<CanonicalExamId>(DEFAULT_CANONICAL_EXAM.id);
  const [lastActivity, setLastActivity] = useState<LastActivityRecord | null>(null);

  useEffect(() => {
    const stored = getStoredDesiredExamId();
    if (stored) {
      setSelectedId(stored);
      onExamChange?.(getCanonicalExam(stored).habitTab, stored);
    }
    setLastActivity(getLastActivity());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectExam = (id: CanonicalExamId) => {
    setSelectedId(id);
    setStoredDesiredExamId(id);
    const exam = getCanonicalExam(id);
    const href = exam.specialHref || `/prepare/${exam.prepareSlug}`;
    recordLastActivity({
      labelBn: exam.labelBn,
      href,
      examId: id,
    });
    setLastActivity(getLastActivity());
    onExamChange?.(exam.habitTab, id);
  };

  const activeExam = getCanonicalExam(selectedId);
  const primaryHref = activeExam.specialHref || `/prepare/${activeExam.prepareSlug}`;
  const primaryLabel =
    activeExam.specialLabelBn || `${activeExam.shortLabelBn} প্রস্তুতি শুরু করুন`;

  return (
    <section className="relative overflow-hidden pt-10 md:pt-14 pb-12 md:pb-16 bg-gradient-to-br from-[#052E2B] via-[#0B5A54] to-[#0E6B63] text-[#FFF9EE] border-b border-[#C5A880]/40">
      {/* Subtle decorative radial glows */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#C5A880]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-emerald-400/10 blur-3xl"
      />

      <div className="max-w-6xl mx-auto px-4 relative z-10">
        {/* Eyebrow Pill */}
        <div className="flex flex-wrap items-center justify-center gap-2 mb-5">
          <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-[#C5A880]/40 backdrop-blur-sm text-xs sm:text-sm font-bold text-[#FDE68A] tracking-wide">
            <Compass className="w-3.5 h-3.5 text-[#FDE68A]" aria-hidden="true" />
            <span>বিসিএস · ব্যাংক · প্রাইমারি · NTRCA · সরকারি চাকরি</span>
          </span>

          {lastActivity && (
            <Link
              href={lastActivity.href}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#FFF9EE]/15 hover:bg-[#FFF9EE]/25 border border-[#FFF9EE]/30 text-xs font-bold text-white no-underline transition-colors"
            >
              <History className="w-3.5 h-3.5 text-[#FDE68A]" aria-hidden="true" />
              <span>সর্বশেষ দেখা: {lastActivity.labelBn}</span>
              <ArrowRight className="w-3 h-3 text-[#FDE68A]" aria-hidden="true" />
            </Link>
          )}
        </div>

        {/* Main Headline */}
        <div className="text-center max-w-4xl mx-auto">
          <h1 className="text-3xl sm:text-5xl md:text-[54px] font-black tracking-tight mb-4 leading-[1.15] text-white">
            বিসিএস, ব্যাংক ও সরকারি চাকরির{' '}
            <span className="text-[#FDE68A]">
              গোছানো প্রস্তুতি
            </span>
          </h1>

          <p className="text-sm sm:text-lg text-[#FFF9EE]/85 font-normal max-w-2xl mx-auto mb-7 leading-relaxed">
            আপনার লক্ষ্য পরীক্ষা বেছে নিন। নম্বর বণ্টন, যাচাই করা বিগত প্রশ্ন ও নিয়মিত মক টেস্ট দিয়ে ধাপে ধাপে প্রস্তুতি নিন।
          </p>
        </div>

        {/* Interactive Exam Selector */}
        <div className="max-w-4xl mx-auto mb-8">
          <p className="text-center text-xs font-extrabold uppercase tracking-wider text-[#FDE68A]/90 mb-3 flex items-center justify-center gap-1.5">
            <Target className="w-3.5 h-3.5" aria-hidden="true" />
            <span>লক্ষ্য পরীক্ষা বেছে নিন</span>
          </p>

          <div
            role="tablist"
            aria-label="লক্ষ্য পরীক্ষা নির্বাচন"
            className="flex flex-wrap items-center justify-center gap-2 mb-5"
          >
            {CANONICAL_EXAMS.map((exam) => {
              const isSelected = exam.id === activeExam.id;
              return (
                <button
                  key={exam.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => handleSelectExam(exam.id)}
                  className={`px-3.5 sm:px-4 py-2 rounded-full text-xs sm:text-sm font-bold transition-all cursor-pointer border ${
                    isSelected
                      ? 'bg-[#FFF9EE] text-[#052E2B] border-[#FFF9EE] shadow-lg shadow-black/20 scale-[1.03]'
                      : 'bg-white/10 text-[#FFF9EE]/90 border-white/20 hover:bg-white/20 hover:border-white/40'
                  }`}
                >
                  {exam.shortLabelBn}
                </button>
              );
            })}
          </div>

          {/* Personalized Exam Command Card */}
          <div className="bg-[#FFF9EE] text-[#1A2E2A] rounded-3xl border border-[#C5A880]/70 p-5 sm:p-6 shadow-2xl shadow-black/25">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B5A54] text-[#FFF9EE] text-[11px] font-black">
                    <Target className="w-3 h-3" aria-hidden="true" />
                    {activeExam.badgeBn}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-[#0B5A54] bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-full">
                    <Clock className="w-3 h-3" aria-hidden="true" />
                    {activeExam.marksInfoBn} · {activeExam.timeInfoBn}
                  </span>
                </div>

                <h2 className="text-lg sm:text-2xl font-black text-stone-900 m-0">
                  {activeExam.labelBn}
                </h2>

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[#1A2E2A]/80 font-semibold">
                  {activeExam.focusAreasBn.map((area) => (
                    <span key={area} className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 text-[#0B5A54] shrink-0" aria-hidden="true" />
                      {area}
                    </span>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <Link
                  href={primaryHref}
                  onClick={() =>
                    recordLastActivity({
                      labelBn: activeExam.labelBn,
                      href: primaryHref,
                      examId: activeExam.id,
                    })
                  }
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-[#0B5A54] hover:bg-[#0F766E] text-[#FFF9EE] font-black text-xs sm:text-sm inline-flex items-center gap-2 no-underline transition-colors shadow-sm"
                >
                  <GraduationCap className="w-4 h-4" aria-hidden="true" />
                  <span>{primaryLabel}</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>

                {activeExam.specialHref && (
                  <Link
                    href={`/prepare/${activeExam.prepareSlug}`}
                    className="min-h-[46px] px-4 py-2.5 rounded-xl bg-white hover:bg-[#FAF8F3] text-[#1A2E2A] font-bold text-xs sm:text-sm border border-[#C5A880]/70 inline-flex items-center gap-1.5 no-underline transition-colors"
                  >
                    <span>সিলেবাস ও প্রশ্ন</span>
                  </Link>
                )}

                <Link
                  href="/daily-10"
                  className="min-h-[46px] px-4 py-2.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-950 font-bold text-xs sm:text-sm border border-amber-300/80 inline-flex items-center gap-1.5 no-underline transition-colors"
                >
                  <PlayCircleFilled className="text-amber-700 text-base" aria-hidden="true" />
                  <span>আজকের ১০ (ফ্রি)</span>
                </Link>

                <a
                  href="#all-resources"
                  className="min-h-[46px] px-3.5 py-2.5 rounded-xl bg-white/80 hover:bg-white text-[#0B5A54] font-bold text-xs sm:text-sm border border-[#0B5A54]/20 inline-flex items-center gap-1.5 no-underline transition-colors"
                >
                  <LayoutGrid className="w-4 h-4" aria-hidden="true" />
                  <span>সব ফিচার</span>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Dynamic Concept Lab Spotlight */}
        <DynamicExamTeaser />

        {/* Hero Trust Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 max-w-5xl mx-auto border-t border-white/15 pt-6 text-xs sm:text-sm font-semibold text-[#FFF9EE]/90">
          {[
            { icon: ShieldCheck, text: 'বিসিএস প্রিলি ও লিখিত প্যাটার্ন' },
            { icon: Award, text: 'বাংলাদেশ ব্যাংক ও সমন্বিত ৮ ব্যাংক' },
            { icon: BookmarkCheck, text: 'প্রাইমারি, NTRCA ও সরকারি চাকরি' },
            { icon: Brain, text: 'যাচাইকৃত বিগত বছরের প্রশ্ন ও ব্যাখ্যা' },
          ].map((item, idx) => {
            const IconComp = item.icon;
            return (
              <div
                key={idx}
                className="flex items-center justify-center gap-2 text-center"
              >
                <IconComp className="w-4 h-4 text-[#FDE68A] shrink-0" aria-hidden="true" />
                <span>{item.text}</span>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
