'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { toBnDigits } from '../lib/bn-digits';

/**
 * Homepage deadline strip. Renders only when verified circulars exist -
 * never invents a deadline to fill the space.
 */
export default function CircularsStrip({ initialItems }: { initialItems?: any[] }) {
  const hasInitial = Array.isArray(initialItems);
  const [items, setItems] = useState<any[]>(hasInitial ? initialItems : []);
  const [loaded, setLoaded] = useState(hasInitial);

  useEffect(() => {
    if (hasInitial) return;
    fetch('/api/circulars?limit=3')
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (json?.success) setItems(json.circulars || []);
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [hasInitial]);

  if (loaded && items.length === 0) return null;

  const isSingle = loaded && items.length === 1;

  return (
    <section className="py-10 md:py-12 bg-[#FAF8F3] border-b border-[#C5A880]/40 min-h-[210px]">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex flex-wrap items-end justify-between gap-3 mb-5">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-[#1A2E2A] m-0">
              {isSingle ? 'চলমান সার্কুলার ও শেষ তারিখ' : 'সার্কুলার ও শেষ তারিখ'}
            </h2>
            <p className="text-sm text-[#1A2E2A]/75 mt-1 m-0">
              {isSingle
                ? 'সূত্রসহ যাচাই করা ১টি চলমান নিয়োগ বিজ্ঞপ্তি — বানানো তারিখ নেই।'
                : 'সূত্রসহ যাচাই করা আসন্ন ডেডলাইন — বানানো তারিখ নেই।'}
            </p>
          </div>
          <Link
            href="/circulars"
            className="text-sm font-bold text-[#0B5A54] hover:text-[#0F766E]"
          >
            {isSingle ? 'বিস্তারিত দেখুন →' : 'সব সার্কুলার দেখুন →'}
          </Link>
        </div>

        {!loaded ? (
          <div className="grid sm:grid-cols-3 gap-3" aria-busy="true">
            <div className="bg-white rounded-2xl border border-[#C5A880]/40 p-4 h-[108px] animate-pulse" />
          </div>
        ) : (
        <div className={`grid gap-3 ${isSingle ? 'sm:grid-cols-1 max-w-xl' : 'sm:grid-cols-3'}`}>
          {items.map((c) => (
            <Link
              key={String(c._id)}
              href="/circulars"
              className="block bg-white rounded-2xl border border-gray-200 p-4 shadow-xs hover:border-teal-400 hover:shadow-md transition"
            >
              <span className="block text-[10px] font-black text-emerald-700 uppercase tracking-wide">
                {c.organisation}
              </span>
              <span className="block text-sm font-black text-slate-900 mt-1 leading-snug line-clamp-2">
                {c.titleBn}
              </span>
              <span
                className={`mt-2.5 inline-block text-[10px] font-black rounded-full px-2 py-0.5 border ${
                  c.daysLeft === null
                    ? 'bg-slate-50 text-slate-500 border-slate-200'
                    : c.daysLeft <= 3
                      ? 'bg-rose-50 text-rose-700 border-rose-200'
                      : c.daysLeft <= 7
                        ? 'bg-amber-50 text-amber-800 border-amber-200'
                        : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                }`}
              >
                {c.daysLeft === null
                  ? 'শেষ তারিখ ঘোষণা হয়নি'
                  : c.daysLeft === 0
                    ? 'আজ শেষ দিন!'
                    : `${toBnDigits(c.daysLeft)} দিন বাকি`}
              </span>
            </Link>
          ))}
        </div>
        )}
      </div>
    </section>
  );
}
