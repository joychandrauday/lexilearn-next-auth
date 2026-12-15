'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { WarningOutlined, ThunderboltOutlined, RightOutlined } from '@ant-design/icons';
import { toBnDigits } from '../lib/bn-digits';

/**
 * "তোমার দুর্বল জায়গা" - reads the unified Attempt history.
 * Renders nothing for guests or when the API is unavailable.
 */
export default function WeaknessCard() {
  const [data, setData] = useState<any>(null);

  useEffect(() => {
    axios
      .get('/api/user/weakness')
      .then((res) => setData(res.data))
      .catch(() => {});
  }, []);

  if (!data?.success) return null;

  const weakTopics: any[] = data.weakTopics || [];

  return (
    <section className="rounded-3xl border border-slate-200/90 shadow-sm bg-white p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200/60 text-rose-600 flex items-center justify-center text-2xl">
            <WarningOutlined />
          </div>
          <div>
            <h2 className="text-xl font-black text-slate-900 m-0">তোমার দুর্বল জায়গা</h2>
            <p className="text-xs text-slate-500 font-medium m-0">
              সব সারফেসের উত্তর মিলিয়ে অটো-বিশ্লেষণ
            </p>
          </div>
        </div>
        <div className="text-right">
          <span className="text-2xl font-black text-emerald-600">
            {toBnDigits(data.overallAccuracy)}%
          </span>
          <span className="block text-[10px] uppercase tracking-wider text-slate-400 font-bold">
            সার্বিক নির্ভুলতা
          </span>
        </div>
      </div>

      {weakTopics.length === 0 ? (
        <p className="text-xs text-slate-500 m-0 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">
          আরও প্রশ্ন উত্তর দাও — একই টপিকে ৫টা উত্তর হলেই দুর্বল জায়গার বিশ্লেষণ শুরু হবে।
          (এখন পর্যন্ত {toBnDigits(data.totalAttempts)}টা উত্তর রেকর্ড হয়েছে)
        </p>
      ) : (
        <ul className="list-none p-0 m-0 space-y-2.5">
          {weakTopics.map((t) => (
            <li key={t.topic}>
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 mb-1">
                <span className="truncate">{t.labelBn}</span>
                <span className={t.accuracy < 50 ? 'text-rose-600' : 'text-amber-600'}>
                  {toBnDigits(t.accuracy)}% ({toBnDigits(t.correct)}/{toBnDigits(t.total)})
                </span>
              </div>
              <div className="h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className={`h-full rounded-full ${t.accuracy < 50 ? 'bg-rose-500' : 'bg-amber-500'}`}
                  style={{ width: `${Math.max(4, t.accuracy)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 mt-4 pt-3 border-t border-slate-100">
        <Link
          href="/mistakes"
          className="inline-flex items-center gap-1.5 text-xs font-black text-rose-700 hover:underline"
        >
          <ThunderboltOutlined /> আজকের রিভিশন ({toBnDigits(data.dueCount)}টা)
        </Link>
        <Link
          href="/question-bank"
          className="inline-flex items-center gap-1 text-[11px] font-bold text-emerald-700 hover:underline"
        >
          প্রশ্নব্যাংক <RightOutlined className="text-[9px]" />
        </Link>
      </div>
    </section>
  );
}
