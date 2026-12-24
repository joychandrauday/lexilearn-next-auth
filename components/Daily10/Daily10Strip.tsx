'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Zap, ArrowRight } from 'lucide-react';
import { toBnDigits } from '../../lib/bn-digits';
import { todayDhaka } from '../../lib/date-dhaka';

/**
 * Compact Daily-10 strip for /prepare, /prepare/[category], and Home.
 * Reads localStorage in-progress state so returning users see resume count
 * (e.g. "আজকের Daily-10 বাকি আছে (৪/১০)") without any layout shift.
 */
export default function Daily10Strip({ className = '' }: { className?: string }) {
  const [answeredCount, setAnsweredCount] = useState<number | null>(null);
  const [totalCount, setTotalCount] = useState<number>(10);

  useEffect(() => {
    try {
      const date = todayDhaka();
      const progressRaw = localStorage.getItem(`owl-daily10-progress-${date}`);
      if (progressRaw) {
        const parsed = JSON.parse(progressRaw);
        if (parsed && !parsed.completed && typeof parsed.answeredCount === 'number' && parsed.answeredCount > 0) {
          setAnsweredCount(parsed.answeredCount);
          if (typeof parsed.total === 'number' && parsed.total > 0) {
            setTotalCount(parsed.total);
          }
        }
      }
    } catch {
      /* ignore storage errors */
    }
  }, []);

  const isResuming = answeredCount !== null && answeredCount > 0 && answeredCount < totalCount;

  return (
    <section
      aria-label="আজকের Daily-10"
      className={`rounded-2xl border border-[#C5A880]/60 bg-[#FFF9EE] px-4 py-3.5 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-start sm:items-center gap-3 min-w-0">
        <span className="w-9 h-9 rounded-xl bg-[#0B5A54] text-[#FFF9EE] flex items-center justify-center shrink-0">
          <Zap className="w-4 h-4" aria-hidden="true" />
        </span>
        <div className="min-w-0">
          <p className="m-0 text-sm font-black text-[#1A2E2A]">
            {isResuming
              ? `আজকের Daily-10 বাকি আছে (${toBnDigits(answeredCount)}/${toBnDigits(totalCount)})`
              : 'আজকের Daily-10 — প্রতিদিন ১০টি যাচাইকৃত প্রশ্ন'}
          </p>
          <p className="m-0 text-xs text-[#1A2E2A]/70">
            {isResuming
              ? 'যেখানে থেমেছিলেন সেখান থেকেই বাকি প্রশ্নগুলো শেষ করুন।'
              : 'লগইন ছাড়াই ৫ মিনিটে সমাধান ও তাৎক্ষণিক ব্যাখ্যা দেখুন।'}
          </p>
        </div>
      </div>

      <Link
        href="/daily-10"
        className="min-h-[40px] px-4 py-2 rounded-xl bg-[#0B5A54] hover:bg-[#0F766E] text-[#FFF9EE] text-xs font-black inline-flex items-center justify-center gap-1.5 no-underline shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5A54]"
      >
        <span>{isResuming ? 'চালিয়ে যান' : 'আজকের Daily-10 শুরু করুন'}</span>
        <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
      </Link>
    </section>
  );
}
