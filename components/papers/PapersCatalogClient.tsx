'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, PlayCircle, RotateCcw, Search } from 'lucide-react';
import { toBnDigits } from '../../lib/bn-digits';
import { formatPaperTitleBn } from '../../lib/prepare/paper-slug';
import type { PaperCatalogItem, PapersQueryResult } from '../../lib/prepare/papers';

export type { PaperCatalogItem };

const PAGE_LIMIT = 24;

const EXAM_CHIPS: Array<{ id: string; label: string }> = [
  { id: 'all', label: 'সব পরীক্ষা' },
  { id: 'bcs', label: 'বিসিএস (BCS)' },
  { id: 'bank', label: 'ব্যাংক (Bank)' },
  { id: 'ntrca', label: 'এনটিআরসিএ' },
  { id: 'primary', label: 'প্রাইমারি' },
  { id: 'govt', label: 'সরকারি চাকরি' },
];

function cleanPreview(raw?: string): string {
  if (!raw) return '';
  const plain = raw.replace(/\s+/g, ' ').trim();
  if (plain.length <= 115) return plain;
  return `${plain.slice(0, 115).trim()}…`;
}

export default function PapersCatalogClient({
  initialData,
}: {
  initialData: PapersQueryResult;
}) {
  const [selectedExam, setSelectedExam] = useState<string>('all');
  const [selectedYear, setSelectedYear] = useState<string>('all');
  const [query, setQuery] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [page, setPage] = useState<number>(initialData.page || 1);

  const [papers, setPapers] = useState<PaperCatalogItem[]>(initialData.papers);
  const [total, setTotal] = useState<number>(initialData.total);
  const [totalPages, setTotalPages] = useState<number>(initialData.totalPages);
  const [years] = useState<number[]>(initialData.years || []);
  const [loading, setLoading] = useState<boolean>(false);

  const isFirstRender = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 250);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }

    if (
      selectedExam === 'all' &&
      selectedYear === 'all' &&
      debouncedQuery === '' &&
      page === 1
    ) {
      setPapers(initialData.papers);
      setTotal(initialData.total);
      setTotalPages(initialData.totalPages);
      setLoading(false);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    const params = new URLSearchParams({
      exam: selectedExam,
      year: selectedYear,
      q: debouncedQuery,
      page: String(page),
      limit: String(PAGE_LIMIT),
    });

    fetch(`/api/papers?${params.toString()}`, { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!json?.success) return;
        setPapers(json.papers || []);
        setTotal(Number(json.total) || 0);
        setTotalPages(Number(json.totalPages) || 1);
      })
      .catch((err) => {
        if (err?.name !== 'AbortError') {
          /* keep previous results on transient network error */
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });

    return () => controller.abort();
  }, [selectedExam, selectedYear, debouncedQuery, page, initialData]);

  const hasFilters = selectedExam !== 'all' || selectedYear !== 'all' || query.trim() !== '';

  const resetFilters = () => {
    setSelectedExam('all');
    setSelectedYear('all');
    setQuery('');
    setDebouncedQuery('');
    setPage(1);
  };

  const handleExamChange = (examId: string) => {
    setSelectedExam(examId);
    setPage(1);
  };

  const handleYearChange = (yearVal: string) => {
    setSelectedYear(yearVal);
    setPage(1);
  };

  const handleQueryChange = (val: string) => {
    setQuery(val);
    setPage(1);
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
                onClick={() => handleExamChange(chip.id)}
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
              onChange={(e) => handleQueryChange(e.target.value)}
              placeholder="পরীক্ষার নাম, সাল বা প্রশ্নের বিষয় লিখুন…"
              aria-label="প্রশ্নপত্র খুঁজুন"
              className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl border border-[#C5A880]/60 bg-[#FAF8F3] text-sm text-[#1A2E2A] placeholder:text-[#1A2E2A]/45 focus:outline-none focus:border-[#0B5A54] focus:bg-white"
            />
          </div>

          <div className="sm:w-44 shrink-0">
            <select
              value={selectedYear}
              onChange={(e) => handleYearChange(e.target.value)}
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
          <span>
            মোট {toBnDigits(total)}টি প্রশ্নপত্র পাওয়া গেছে
            {totalPages > 1 ? ` · পাতা ${toBnDigits(page)}/${toBnDigits(totalPages)}` : ''}
          </span>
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
      {papers.length === 0 && !loading ? (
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
        <section
          aria-busy={loading}
          className={`grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 transition-opacity ${loading ? 'opacity-60' : 'opacity-100'}`}
        >
          {papers.map((p) => {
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

      {/* Pagination */}
      {totalPages > 1 && (
        <nav aria-label="প্রশ্নপত্র পাতা" className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            disabled={page <= 1 || loading}
            onClick={() => {
              setPage((p) => Math.max(1, p - 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#C5A880]/60 bg-white text-xs font-bold text-[#1A2E2A] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:border-[#0B5A54]"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            আগের পাতা
          </button>

          <span className="px-3 text-xs font-black text-[#0B5A54]">
            পাতা {toBnDigits(page)} / {toBnDigits(totalPages)}
          </span>

          <button
            type="button"
            disabled={page >= totalPages || loading}
            onClick={() => {
              setPage((p) => Math.min(totalPages, p + 1));
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="min-h-[40px] px-3.5 py-2 rounded-xl border border-[#C5A880]/60 bg-white text-xs font-bold text-[#1A2E2A] inline-flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:border-[#0B5A54]"
          >
            পরের পাতা
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </nav>
      )}
    </div>
  );
}
