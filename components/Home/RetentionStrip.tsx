'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { CheckCircle2, Circle, Flame, RotateCcw, Shield, Trophy } from 'lucide-react';
import { toBnDigits } from '@/lib/bn-digits';
import { trackGa4Event } from '@/lib/analytics/ga4';

interface RetentionSummary {
  guest?: boolean;
  streak: number;
  longestStreak: number;
  freezeAvailable: boolean;
  milestones: Array<{ days: number; achieved: boolean }>;
  checklist: {
    daily10: boolean;
    concept: boolean;
    mistakeReview: boolean;
  };
  dueMistakeCount: number;
  onboardingCompleted: boolean;
}

export default function RetentionStrip({ compact = false }: { compact?: boolean }) {
  const { status } = useSession();
  const [data, setData] = useState<RetentionSummary | null>(null);
  const dueTrackedRef = useRef(false);

  useEffect(() => {
    if (status !== 'authenticated') return;
    let alive = true;
    fetch('/api/user/retention-summary')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (alive && json?.success && !json.guest) {
          setData(json);
          if (!dueTrackedRef.current && json.dueMistakeCount > 0) {
            dueTrackedRef.current = true;
            trackGa4Event('mistake_due_view', {
              due_count: json.dueMistakeCount,
              source: compact ? 'dashboard_strip' : 'home_strip',
            });
          }
        }
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [status, compact]);

  if (status !== 'authenticated' || !data) return null;

  const doneCount = [data.checklist.daily10, data.checklist.concept, data.checklist.mistakeReview].filter(
    Boolean
  ).length;

  return (
    <section
      aria-label="আপনার দৈনিক প্রস্তুতি ও রিভিশন"
      className={compact ? 'mb-6' : 'py-6 bg-[#FAF8F3] border-b border-[#C5A880]/40'}
    >
      <div className={compact ? '' : 'max-w-7xl mx-auto px-4'}>
        <div className="grid gap-4 md:grid-cols-3">
          {/* Card 1: Streak + Weekly Freeze + Milestones */}
          <div className="rounded-2xl border border-[#C5A880]/50 bg-white p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-amber-700 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-full">
                  <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                  দৈনিক ধারা
                </span>
                <span
                  className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                    data.freezeAvailable
                      ? 'bg-sky-50 text-sky-800 border-sky-200'
                      : 'bg-slate-50 text-slate-500 border-slate-200'
                  }`}
                >
                  <Shield className="w-3 h-3" aria-hidden="true" />
                  {data.freezeAvailable ? '১টি ফ্রীজ বাকি' : 'সাপ্তাহিক ফ্রীজ ব্যবহৃত'}
                </span>
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-[#1A2E2A]">
                  {toBnDigits(data.streak)} দিন
                </span>
                <span className="text-xs text-slate-500">
                  সর্বোচ্চ: {toBnDigits(data.longestStreak)} দিন
                </span>
              </div>
            </div>

            <div className="mt-4 flex items-center gap-2">
              {data.milestones.map((m) => (
                <div
                  key={m.days}
                  className={`flex-1 rounded-xl border px-2 py-1.5 text-center text-[11px] font-bold ${
                    m.achieved
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                      : 'border-slate-200 bg-slate-50 text-slate-500'
                  }`}
                >
                  <Trophy className="w-3 h-3 inline mr-1" aria-hidden="true" />
                  {toBnDigits(m.days)} দিন
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Today's 3-item Checklist */}
          <div className="rounded-2xl border border-[#C5A880]/50 bg-white p-5 shadow-xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="m-0 text-sm font-black text-[#1A2E2A]">আজকের চেকলিস্ট</h3>
              <span className="text-xs font-bold text-[#0F766E]">
                {toBnDigits(doneCount)} / {toBnDigits(3)} সম্পন্ন
              </span>
            </div>
            <ul className="m-0 list-none space-y-2 p-0 text-xs sm:text-sm">
              {[
                { key: 'daily10', label: 'আজকের ১০টি MCQ সমাধান করুন', href: '/daily-10', done: data.checklist.daily10 },
                { key: 'concept', label: '১টি কনসেপ্ট অনুশীলন করুন', href: '/concept-lab', done: data.checklist.concept },
                { key: 'mistake', label: 'ভুলের খাতা রিভিশন দিন', href: '/mistakes/review', done: data.checklist.mistakeReview },
              ].map((item) => (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    className={`flex items-center justify-between rounded-xl border px-3 py-2 no-underline transition ${
                      item.done
                        ? 'border-emerald-200 bg-emerald-50/60 text-emerald-900'
                        : 'border-slate-200 bg-slate-50/50 text-slate-800 hover:border-[#0F766E]'
                    }`}
                  >
                    <span className="flex items-center gap-2 font-semibold">
                      {item.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                      ) : (
                        <Circle className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
                      )}
                      {item.label}
                    </span>
                    <span className="text-[11px] font-bold text-[#0F766E]">
                      {item.done ? 'সম্পন্ন' : 'শুরু করুন →'}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Card 3: Mistake Due Revision Queue */}
          <div className="rounded-2xl border border-[#C5A880]/50 bg-white p-5 shadow-xs flex flex-col justify-between">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-black text-[#0B5A54] bg-[#FAF8F3] border border-[#C5A880]/50 px-2.5 py-1 rounded-full">
                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                নিয়মিত ভুল রিভিশন
              </span>
              <h3 className="mt-3 mb-1 text-xl font-black text-[#1A2E2A]">
                {data.dueMistakeCount > 0
                  ? `আজ ${toBnDigits(data.dueMistakeCount)}টা ভুলের revision due`
                  : 'আজ কোনো ভুলের revision due নেই'}
              </h3>
              <p className="m-0 text-xs text-slate-600 leading-relaxed">
                {data.dueMistakeCount > 0
                  ? 'আগে ভুল করা প্রশ্নগুলো এখন রিভিশন দিলে দীর্ঘমেয়াদে মনে থাকবে।'
                  : 'দারুণ! আপনার আজকের নির্ধারিত সব ভুল রিভিশন সম্পন্ন হয়েছে।'}
              </p>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2">
              <Link
                href={data.dueMistakeCount > 0 ? '/mistakes/review' : '/mistakes'}
                className="inline-flex items-center justify-center rounded-xl bg-[#0B5A54] px-4 py-2 text-xs font-black text-white no-underline hover:bg-[#0F766E]"
              >
                {data.dueMistakeCount > 0 ? 'রিভিশন সেশন শুরু করুন →' : 'ভুলের খাতা দেখুন →'}
              </Link>
              {!data.onboardingCompleted && (
                <Link
                  href="/onboarding"
                  className="inline-flex items-center justify-center rounded-xl border border-[#0B5A54] px-3 py-2 text-xs font-bold text-[#0B5A54] no-underline hover:bg-emerald-50"
                >
                  রিমাইন্ডার সেটআপ
                </Link>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
