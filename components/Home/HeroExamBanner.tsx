'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookmarkCheck,
  Brain,
  Compass,
  History,
  ShieldCheck,
} from 'lucide-react';
import { PlayCircleFilled } from '@ant-design/icons';
import { toBnDigits } from '../../lib/bn-digits';
import { todayDhaka } from '../../lib/date-dhaka';
import {
  getLastActivity,
  LastActivityRecord,
} from '../../lib/utils/activity-tracker';

export default function HeroExamBanner() {
  const [lastActivity, setLastActivity] = useState<LastActivityRecord | null>(null);
  const [resumeInfo, setResumeInfo] = useState<{ answered: number; total: number } | null>(null);

  useEffect(() => {
    setLastActivity(getLastActivity());
    try {
      const date = todayDhaka();
      const raw = localStorage.getItem(`owl-daily10-progress-${date}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && !parsed.completed && typeof parsed.answeredCount === 'number' && parsed.answeredCount > 0) {
          setResumeInfo({
            answered: parsed.answeredCount,
            total: typeof parsed.total === 'number' && parsed.total > 0 ? parsed.total : 10,
          });
        }
      }
    } catch {
      /* ignore */
    }
  }, []);

  return (
    <section className="relative overflow-hidden pt-10 md:pt-14 pb-10 md:pb-14 bg-gradient-to-br from-[#052E2B] via-[#0B5A54] to-[#0E6B63] text-[#FFF9EE] border-b border-[#C5A880]/40">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 -right-24 w-96 h-96 rounded-full bg-[#C5A880]/15 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-24 -left-24 w-96 h-96 rounded-full bg-emerald-400/10 blur-3xl"
      />

      <div className="max-w-5xl mx-auto px-4 relative z-10">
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
        <div className="text-center max-w-3xl mx-auto">
          <h1 className="text-3xl sm:text-5xl md:text-[52px] font-black tracking-tight mb-4 leading-[1.15] text-white">
            বিসিএস, ব্যাংক ও সরকারি চাকরির{' '}
            <span className="text-[#FDE68A]">গোছানো প্রস্তুতি</span>
          </h1>

          <p className="text-sm sm:text-lg text-[#FFF9EE]/85 font-normal max-w-2xl mx-auto mb-7 leading-relaxed">
            অ্যাকাউন্ট ছাড়াই প্রতিদিন ১০টি প্রশ্নের ফ্রি অনুশীলন করুন, নম্বর বণ্টন ও সংক্ষিপ্ত নোট দেখুন এবং নিজের প্রস্তুতি যাচাই করুন।
          </p>

          {resumeInfo && (
            <p className="mb-4 inline-flex items-center gap-2 rounded-full bg-amber-400/20 border border-amber-300/40 px-3.5 py-1 text-xs font-bold text-[#FDE68A]">
              আজকের Daily-10 বাকি আছে ({toBnDigits(resumeInfo.answered)}/{toBnDigits(resumeInfo.total)})
            </p>
          )}

          {/* Single Primary CTA + Single Secondary CTA */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-8">
            <Link
              href="/daily-10"
              className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-2xl bg-[#FFF9EE] hover:bg-white text-[#052E2B] font-black text-sm sm:text-base inline-flex items-center justify-center gap-2 no-underline transition-colors shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <PlayCircleFilled className="text-[#0B5A54] text-lg" aria-hidden="true" />
              <span>{resumeInfo ? 'আজকের Daily-10 চালিয়ে যান' : 'আজকের Daily-10 শুরু করুন'}</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>

            <Link
              href="/prepare"
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-[#FFF9EE] font-bold text-sm sm:text-base border border-white/30 inline-flex items-center justify-center gap-2 no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <span>প্রস্তুতি বাছুন</span>
            </Link>
          </div>
        </div>

        {/* Hero Trust Highlights */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 max-w-5xl mx-auto border-t border-white/15 pt-6 text-xs sm:text-sm font-semibold text-[#FFF9EE]/90">
          {[
            { icon: ShieldCheck, text: 'বিসিএস প্রিলি ও লিখিত প্যাটার্ন' },
            { icon: Award, text: 'বাংলাদেশ ব্যাংক ও সমন্বিত ৮ ব্যাংক' },
            { icon: BookmarkCheck, text: 'প্রাইমারি, NTRCA ও সরকারি চাকরি' },
            { icon: Brain, text: 'বিগত বছরের প্রশ্ন ও বিস্তারিত ব্যাখ্যা' },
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
