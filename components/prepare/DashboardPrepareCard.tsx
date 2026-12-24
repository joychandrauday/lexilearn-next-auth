'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { toBnDigits } from '../../lib/bn-digits';

interface Summary {
  guest?: boolean;
  weakest?: Array<{ topicKey: string; labelBn: string; accuracy: number | null; attempts: number }>;
  dueCount?: number;
  recentMocks?: Array<{ setSlug: string; netScore: number; completedAt: string }>;
  suggestedNext?: { labelBn: string; href: string; reasonBn: string };
}

/** Dashboard card: weakest topics, due revision, recent mock trend, next action. */
export default function DashboardPrepareCard() {
  const [data, setData] = useState<Summary | null>(null);

  useEffect(() => {
    fetch('/api/prepare/dashboard-summary')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success && !json.guest) setData(json);
      })
      .catch(() => {});
  }, []);

  if (!data) return null;
  const weakest = data.weakest || [];
  const mocks = (data.recentMocks || []).slice().reverse();

  return (
    <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="m-0 text-base font-black text-slate-900">প্রস্তুতি সারসংক্ষেপ</h2>
        {data.suggestedNext && (
          <Link
            href={data.suggestedNext.href}
            className="text-xs font-bold px-3 py-1.5 rounded-xl bg-[#0F766E] text-white hover:bg-[#115E59]"
          >
            {data.suggestedNext.labelBn} →
          </Link>
        )}
      </div>

      <div className="grid sm:grid-cols-3 gap-3 text-sm">
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5">
          <div className="text-[11px] font-bold text-slate-500">আজকের রিভিশন বাকি</div>
          <div className="text-lg font-black text-slate-900">{toBnDigits(data.dueCount || 0)}টা</div>
          {(data.dueCount || 0) > 0 && (
            <Link href="/mistakes" className="text-[11px] font-bold text-[#0F766E] hover:underline">ভুলের খাতায় যান →</Link>
          )}
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 sm:col-span-2">
          <div className="text-[11px] font-bold text-slate-500">সাম্প্রতিক মক নেট স্কোর</div>
          {mocks.length ? (
            <div className="mt-1 flex flex-wrap gap-1.5">
              {mocks.map((m, i) => (
                <span key={`${m.setSlug}-${i}`} className="text-xs font-bold px-2 py-1 rounded-lg bg-white border border-slate-200 text-slate-700">
                  {toBnDigits(m.netScore)}
                </span>
              ))}
            </div>
          ) : (
            <div className="mt-1 flex items-center justify-between gap-2 text-xs text-slate-600">
              <span>এখনো কোনো মক টেস্ট দেওয়া হয়নি</span>
              <Link href="/prepare" className="font-bold text-[#0F766E] hover:underline shrink-0">মক টেস্ট দিন →</Link>
            </div>
          )}
        </div>
      </div>

      {weakest.length > 0 ? (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-1.5">
            {weakest.map((w) => (
              <span key={w.topicKey} className="text-xs font-bold px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900">
                {w.labelBn} · {w.accuracy !== null ? `${toBnDigits(w.accuracy)}% নির্ভুলতা` : 'তথ্য কম'} ({toBnDigits(w.attempts)}টি)
              </span>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="font-bold text-slate-600">পরবর্তী ধাপ:</span>
            <Link
              href={`/question-bank?topic=${encodeURIComponent(weakest[0].topicKey)}`}
              className="font-bold text-[#0F766E] hover:underline"
            >
              {weakest[0].labelBn} — ১০টি প্রশ্ন অনুশীলন করুন →
            </Link>
            <span className="text-slate-300">|</span>
            <Link href="/prepare" className="font-bold text-slate-700 hover:text-[#0F766E] hover:underline">
              সংক্ষিপ্ত নোট পড়ুন
            </Link>
          </div>
        </div>
      ) : (
        <p className="m-0 text-xs text-rose-500">
          কোনো টপিকে ৫টার বেশি চেষ্টা হলে দুর্বল টপিকগুলো এখানে দেখা যাবে।
          {data.suggestedNext && <span className="text-slate-400"> · {data.suggestedNext.reasonBn}</span>}
        </p>
      )}

      <p className="m-0 text-[11px] text-slate-400">
        টপিক → নোট → টেস্ট → ভুল → রিভিশন — এই চক্রটাই OwlPrep-এর মূল লুপ।{' '}
        <Link href="/prepare" className="font-bold text-[#0F766E] hover:underline">সব পরীক্ষার প্রস্তুতি</Link>
      </p>
    </section>
  );
}
