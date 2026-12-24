'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { Search, PlayCircle, RotateCcw } from 'lucide-react';
import { toBnDigits } from '../../lib/bn-digits';
import { formatPaperTitleBn } from '../../lib/prepare/paper-slug';

export interface PaperCatalogItem {
  slug: string;
  exam: string;
  year: number | null;
  category: string | null;
  count: number;
  preview?: string;
}

const EXAM_CHIPS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'সব পরীক্ষা' },
  { id: 'bcs', label: 'বিসিএস (BCS)' },
  { id: 'bank', label: 'ব্যাংক (Bank)' },
  { id: 'ntrca', label: 'এনটিআরসিএ' },
  { id: 'primary', label: 'প্রাইমারি' },
  { id: 'govt', label: 'সরকারি চাকরি' },
];

function inferExamBucket(p: PaperCatalogItem): string {
  const cat = (p.category || '').toLowerCase();
  if (cat === 'bcs' || cat === 'bank' || cat === 'ntrca' || cat === 'primary' || cat === 'govt') {
    return cat;
  }
  const text = `${p.exam} ${p.slug}`.toLowerCase();
  if (/bcs|বিসিএস/.test(text)) return 'bcs';
  if (/bank|bb|ব্যাংক|সমন্বিত/.test(text)) return 'bank';
  if (/ntrca|নিবন্ধন|এনটিআরসিএ/.test(text)) return 'ntrca';
  if (/primary|প্রাথমিক|প্রাইমারি/.test(text)) return 'primary';
  return 'govt';
}

function cleanPreview(raw?: string): string {
  if (!raw) return '';
  const plain = raw.replace(/\s+/g, ' ').trim();
  if (plain.length <= 115) return plain;
  return `${plain.slice(0, 115).trim()}…`;
}

export default function PapersCatalogClient({ papers }: { papers: PaperCatalogItem[] }) {
  const [selectedExam, setSelectedExam] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [query, setQuery] = useState<string>('');

  const years = useMemo(() => {
    const set = new Set<number>();
    for (const p of papers) {
      if (typeof p.year === 'number' && p.year > 1900) {
        set.add(p.year);
      }
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [papers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return papers
      .filter((p) => {
        if (selectedExam !== 'all' && inferExamBucket(p) !== selectedExam) return false;
        if (selectedYear !== 'all' && String(p.year || '') !== selectedYear) return false;
        if (!q) return true;
        const title = formatPaperTitleBn(p.exam, p.year).toLowerCase();
        const prev = (p.preview || '').toLowerCase();
        return (
          title.includes(q) ||
          p.exam.toLowerCase().includes(q) ||
          prev.includes(q) ||
          String(p.year || '').includes(q)
        );
      })
      .sort((a, b) => {
        const ya = a.year ?? 0;
        const yb = b.year ?? 0;
        if (yb !== ya) return yb - ya;
        return b.count - a.count;
      });
  }, [papers, selectedExam, selectedYear, query]);

  const hasFilters = selectedExam !== 'all' || selectedYear !== 'all' || query.trim() !== '';

  const resetFilters = () => {
    setSelectedExam('all');
    setSelectedYear('all');
    setQuery('');
  };

  return (
    <div className="space-y-5">
      {/* Above-the-fold filter & search bar */}
      <section
        aria-label="প্রশ্নপত্র ফিল্টার"
        className="rounded-2xl border border-[#C5A880]/55 bg-white p-3.5 sm:p-4 shadow-2xs space-y-3"
      >
        <div
          role="tablist"
          aria-label="পরীক্ষা অনুযায়ী ফিল্টার"
          className="flex flex-wrap items-center gap-1.5"
        >
          {EXAM_CHIPS.map((chip) => {
            const active = selectedExam === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedExam(chip.id)}
                className={`min-h-[36px] px-3 py-1.5 rounded-full text-xs font-bold border transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5A54] ${
                  active
                    ? 'bg-[#0B5A54] text-[#FFF9EE] border-[#0B5A54]'
                    : 'bg-[#FAF8F3] text-[#1A2E2A] border-[#C5A880]/50 hover:border-[#0B5A54]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2.5">
          <div className="relative flex-1 min-w-0">
            <Search
              className="w-4 h-4 text-[#1A2E2A]/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="পরীক্ষার নাম, সাল বা প্রশ্নের বিষয় লিখুন…"
              aria-label="প্রশ্নপত্র খুঁজুন"
              className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-[#C5A880]/60 bg-[#FAF8F3] text-sm text-[#1A2E2A] placeholder:text-[#1A2E2A]/45 focus:outline-none focus:border-[#0B5A54] focus:bg-white"
            />
          </div>

          <div className="sm:w-44 shrink-0">
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              aria-label="বছর অনুযায়ী ফিল্টার"
              className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#C5A880]/60 bg-[#FAF8F3] text-sm font-bold text-[#1A2E2A] focus:outline-none focus:border-[#0B5A54] focus:bg-white"
            >
              <option value="all">সব বছর</option>
              {years.map((y) => (
                <option key={y} value={String(y)}>
                  {toBnDigits(y)} সাল
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs text-[#1A2E2A]/70 font-semibold">
          <span>মোট {toBnDigits(filtered.length)}টি প্রশ্নপত্র পাওয়া গেছে</span>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-[#0B5A54] font-bold hover:underline cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              ফিল্টার রিসেট করুন
            </button>
          )}
        </div>
      </section>

      {/* Papers Grid or Honest Empty State */}
      {filtered.length === 0 ? (
        <section className="rounded-2xl border border-[#C5A880]/60 bg-[#FFF9EE] p-8 text-center space-y-3">
          <p className="m-0 text-base font-black text-[#1A2E2A]">
            আপনার বাছাইকৃত ফিল্টারে কোনো প্রশ্নপত্র পাওয়া যায়নি।
          </p>
          <p className="m-0 text-sm text-[#1A2E2A]/70">
            অন্য পরীক্ষা বা বছর বেছে নিন অথবা সব প্রশ্নপত্র দেখতে ফিল্টার রিসেট করুন।
          </p>
          {hasFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#0B5A54] text-[#FFF9EE] text-xs font-black cursor-pointer hover:bg-[#0F766E] transition-colors"
            >
              সব প্রশ্নপত্র দেখুন
            </button>
          )}
        </section>
      ) : (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p) => {
            const snippet = cleanPreview(p.preview);
            const href = `/papers/${encodeURIComponent(p.slug)}`;
            return (
              <article
                key={p.slug}
                className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/60 p-4 flex flex-col justify-between gap-3 hover:border-[#0B5A54] transition-colors min-w-0"
              >
                <div className="space-y-2 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h2 className="text-sm sm:text-base font-black text-[#1A2E2A] m-0 leading-snug">
                      {formatPaperTitleBn(p.exam, p.year)}
                    </h2>
                    <span className="shrink-0 rounded-full bg-white border border-[#C5A880]/50 px-2.5 py-0.5 text-[11px] font-black text-[#0B5A54]">
                      {toBnDigits(p.count)}টি প্রশ্ন
                    </span>
                  </div>

                  {snippet && (
                    <p className="m-0 text-xs text-[#1A2E2A]/75 leading-relaxed line-clamp-2">
                      <span className="font-bold text-[#1A2E2A]/90">নমুনা প্রশ্ন: </span>
                      {snippet}
                    </p>
                  )}
                </div>

                <Link
                  href={href}
                  aria-label={`${formatPaperTitleBn(p.exam, p.year)} — পরীক্ষা দিন`}
                  className="min-h-[42px] w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#0B5A54] hover:bg-[#0F766E] text-[#FFF9EE] text-xs font-black no-underline transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5A54]"
                >
                  <PlayCircle className="w-4 h-4" aria-hidden="true" />
                  <span>পরীক্ষা দিন</span>
                </Link>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
