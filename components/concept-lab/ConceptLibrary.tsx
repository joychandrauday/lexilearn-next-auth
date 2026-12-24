'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import {
  ArrowRight,
  AlertTriangle,
  Bookmark,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Lightbulb,
  RotateCcw,
  Search,
  Share2,
  X,
} from 'lucide-react';
import MathKatexRenderer from '../math/MathKatexRenderer';
import { toBnDigits } from '../../lib/bn-digits';
import { trackGa4Event } from '../../lib/analytics/ga4';
import {
  ExamTrickDTO,
  ExamTrickSubject,
  SUBJECT_DOT_MAP,
  SUBJECT_FILTERS,
  SUBJECT_LABEL_MAP,
  getDailyFeaturedIndex,
  getDhakaDateStr,
  validatePublicTrick,
} from '../../lib/exam-tricks/helpers';
import { AUDITED_EXAM_TRICKS, TOP_6_FALLBACK_TRICKS } from '../../lib/exam-tricks/seed-data';

const INITIAL_DATE = getDhakaDateStr();
const INITIAL_DAILY_ID =
  AUDITED_EXAM_TRICKS[getDailyFeaturedIndex(AUDITED_EXAM_TRICKS.length, INITIAL_DATE)]?.id ||
  AUDITED_EXAM_TRICKS[0].id;

function computeSubjectCounts(list: ExamTrickDTO[]): Record<'all' | ExamTrickSubject, number> {
  const counts: Record<'all' | ExamTrickSubject, number> = {
    all: list.length,
    math: 0,
    banking: 0,
    english: 0,
    bangla: 0,
    gk: 0,
  };
  for (const item of list) {
    if (item.subject in counts) counts[item.subject]++;
  }
  return counts;
}

function getExamBadgeText(concept: ExamTrickDTO): string {
  if (!concept.practice && concept.examTags && concept.examTags.length > 0) {
    const first = concept.examTags[0];
    return first.year ? `${first.exam} ${first.year}` : first.exam;
  }
  return 'প্র্যাকটিস';
}

interface ConceptLibraryProps {
  initialConceptSlug?: string;
  pendingSaveSlug?: string;
  initialConcepts?: ExamTrickDTO[];
  initialDailyId?: string;
  initialDate?: string;
}

export default function ConceptLibrary({
  initialConceptSlug,
  pendingSaveSlug,
  initialConcepts,
  initialDailyId,
  initialDate,
}: ConceptLibraryProps) {
  const { status: sessionStatus } = useSession();

  const requestedSlug = initialConceptSlug?.replace(/^trick-/, 'concept-');

  const seedPool = initialConcepts && initialConcepts.length > 0 ? initialConcepts : AUDITED_EXAM_TRICKS;
  const resolvedInitDaily = initialDailyId || INITIAL_DAILY_ID;

  const [allConcepts, setAllConcepts] = useState<ExamTrickDTO[]>(seedPool);
  const [dailyFeaturedId, setDailyFeaturedId] = useState<string>(resolvedInitDaily);
  const [selectedId, setSelectedId] = useState<string>(() => {
    if (requestedSlug && seedPool.some((t) => t.id === requestedSlug)) {
      return requestedSlug;
    }
    return resolvedInitDaily;
  });
  const [todayDate, setTodayDate] = useState<string>(initialDate || INITIAL_DATE);
  const [activeSubject, setActiveSubject] = useState<'all' | ExamTrickSubject>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAllGrid, setShowAllGrid] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [guestSaveConcept, setGuestSaveConcept] = useState<ExamTrickDTO | null>(null);
  const autoSavedRef = useRef<boolean>(false);
  const userSelectedRef = useRef<boolean>(false);

  const touchStartXRef = useRef<number | null>(null);
  const gridTopRef = useRef<HTMLDivElement | null>(null);
  const spotlightTopRef = useRef<HTMLElement | null>(null);
  const lastTrackedConceptIdRef = useRef<string>('');

  useEffect(() => {
    if (userSelectedRef.current) return;
    if (requestedSlug && allConcepts.some((t) => t.id === requestedSlug)) {
      setSelectedId(requestedSlug);
    }
  }, [requestedSlug, allConcepts]);

  useEffect(() => {
    let isMounted = true;
    if (seedPool.length === 0) setIsLoading(true);
    fetch('/api/exam-tricks')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => {
        const list = Array.isArray(data?.concepts)
          ? data.concepts
          : Array.isArray(data?.tricks)
          ? data.tricks
          : null;
        if (!isMounted || !data?.success || !list) return;
        const clean: ExamTrickDTO[] = [];
        for (const raw of list) {
          const valid = validatePublicTrick(raw);
          if (valid) clean.push(valid);
        }
        if (clean.length > 0) {
          setAllConcepts(clean);
          if (data.date) setTodayDate(data.date);
          const resolvedDaily =
            data.featuredId && clean.some((t) => t.id === data.featuredId)
              ? data.featuredId
              : clean[getDailyFeaturedIndex(clean.length, data.date || INITIAL_DATE)].id;
          setDailyFeaturedId(resolvedDaily);
          if (requestedSlug && clean.some((t) => t.id === requestedSlug)) {
            setSelectedId(requestedSlug);
          } else if (!requestedSlug) {
            setSelectedId(resolvedDaily);
          }
        }
      })
      .catch(() => {
        if (isMounted) {
          setAllConcepts((prev) => (prev.length > 0 ? prev : TOP_6_FALLBACK_TRICKS));
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [requestedSlug]);

  const subjectCounts = useMemo(() => computeSubjectCounts(allConcepts), [allConcepts]);

  const filteredConcepts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allConcepts.filter((t) => {
      if (activeSubject !== 'all' && t.subject !== activeSubject) return false;
      if (!q) return true;
      return (
        t.titleBn.toLowerCase().includes(q) ||
        t.titleEn.toLowerCase().includes(q) ||
        t.plain.toLowerCase().includes(q) ||
        t.whenToUse.toLowerCase().includes(q) ||
        t.trap.toLowerCase().includes(q) ||
        t.example.question.toLowerCase().includes(q)
      );
    });
  }, [allConcepts, activeSubject, searchQuery]);

  const featuredConcept = useMemo(() => {
    if (filteredConcepts.length === 0) return null;
    return filteredConcepts.find((t) => t.id === selectedId) || filteredConcepts[0];
  }, [filteredConcepts, selectedId]);

  const isDailySelected = Boolean(featuredConcept && featuredConcept.id === dailyFeaturedId);

  useEffect(() => {
    const id = featuredConcept?.id;
    if (!id || lastTrackedConceptIdRef.current === id) return;
    lastTrackedConceptIdRef.current = id;
    trackGa4Event('concept_view', { concept_id: id, source: 'concept_lab' });
  }, [featuredConcept?.id]);

  const gridConcepts = useMemo(() => {
    if (!featuredConcept) return [];
    return filteredConcepts.filter((t) => t.id !== featuredConcept.id);
  }, [filteredConcepts, featuredConcept]);

  const visibleGridConcepts = showAllGrid ? gridConcepts : gridConcepts.slice(0, 4);
  const hiddenCount = Math.max(0, gridConcepts.length - visibleGridConcepts.length);

  const selectConcept = (id: string, scrollIntoSpotlight = false) => {
    userSelectedRef.current = true;
    setSelectedId(id);
    if (typeof window !== 'undefined' && window.location.pathname.startsWith('/concept-lab/')) {
      window.history.replaceState(null, '', `/concept-lab/${encodeURIComponent(id)}`);
    }
    if (scrollIntoSpotlight && spotlightTopRef.current) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      spotlightTopRef.current.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'nearest',
      });
    }
  };

  const cycleFeatured = (delta: number) => {
    if (filteredConcepts.length <= 1 || !featuredConcept) return;
    const idx = filteredConcepts.findIndex((t) => t.id === featuredConcept.id);
    const nextIdx = (idx + delta + filteredConcepts.length) % filteredConcepts.length;
    selectConcept(filteredConcepts[nextIdx].id);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      cycleFeatured(1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      cycleFeatured(-1);
    }
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartXRef.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e: React.TouchEvent) => {
    if (touchStartXRef.current === null) return;
    const diff = touchStartXRef.current - e.changedTouches[0].clientX;
    touchStartXRef.current = null;
    if (Math.abs(diff) > 45) {
      cycleFeatured(diff > 0 ? 1 : -1);
    }
  };

  const persistConceptToNotebook = async (concept: ExamTrickDTO) => {
    setSavingId(concept.id);
    try {
      const res = await fetch('/api/user/notebook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: concept.titleBn,
          itemType: 'rule',
          subject: concept.subject,
          category: SUBJECT_LABEL_MAP[concept.subject],
          secondaryText: concept.plain,
          content: `কখন প্রয়োগ করবেন: ${concept.whenToUse}\nউদাহরণ: ${concept.example.question}\nসমাধান: ${concept.example.solution}`,
          mnemonic: `সাধারণ ভুল: ${concept.trap}`,
          tags: [SUBJECT_LABEL_MAP[concept.subject], getExamBadgeText(concept)],
          targetExam: 'BCS / Bank',
        }),
      });
      if (res.status === 401) {
        try {
          sessionStorage.setItem('owl-pending-concept-save', concept.id);
        } catch {
          /* ignore */
        }
        setGuestSaveConcept(concept);
        return;
      }
      if (!res.ok) throw new Error('Save failed');
      setSavedIds((prev) => ({ ...prev, [concept.id]: true }));
      try {
        sessionStorage.removeItem('owl-pending-concept-save');
      } catch {
        /* ignore */
      }
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        if (url.searchParams.has('pendingSave')) {
          url.searchParams.delete('pendingSave');
          window.history.replaceState(null, '', url.pathname + (url.search || '') + url.hash);
        }
      }
      toast.success('কনসেপ্টটি আপনার স্টাডি নোটবুকে সেভ হয়েছে');
    } catch {
      toast.error('সেভ করা যায়নি, অনুগ্রহ করে আবার চেষ্টা করুন');
    } finally {
      setSavingId(null);
    }
  };

  useEffect(() => {
    if (sessionStatus !== 'authenticated' || autoSavedRef.current || allConcepts.length === 0) return;
    let targetId: string | null = pendingSaveSlug || null;
    if (!targetId && typeof window !== 'undefined') {
      targetId = new URLSearchParams(window.location.search).get('pendingSave');
    }
    if (!targetId) {
      try {
        targetId = sessionStorage.getItem('owl-pending-concept-save');
      } catch {
        /* ignore */
      }
    }
    if (!targetId) return;
    const normalized = targetId.replace(/^trick-/, 'concept-');
    const match = allConcepts.find((c) => c.id === normalized);
    if (!match) return;
    autoSavedRef.current = true;
    setSelectedId(match.id);
    persistConceptToNotebook(match);
  }, [sessionStatus, allConcepts, pendingSaveSlug]);

  const handleSaveToNotebook = async (concept: ExamTrickDTO) => {
    if (sessionStatus !== 'authenticated') {
      try {
        sessionStorage.setItem('owl-pending-concept-save', concept.id);
      } catch {
        /* ignore */
      }
      setGuestSaveConcept(concept);
      return;
    }
    await persistConceptToNotebook(concept);
  };

  const handleShareConcept = async (concept: ExamTrickDTO) => {
    const shareUrl = `https://growwithowl.com/concept-lab/${encodeURIComponent(concept.id)}`;
    const shareText = `${concept.titleBn}\nসূত্র: ${concept.plain}\nকখন প্রয়োগ করবেন: ${concept.whenToUse}\nসাধারণ ভুল: ${concept.trap}\n${shareUrl}`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: `${concept.titleBn} | কনসেপ্ট ল্যাব | OwlPrep`,
          text: shareText,
          url: shareUrl,
        });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        toast.success('কনসেপ্ট লিংক ক্লিপবোর্ডে কপি করা হয়েছে');
      }
    } catch {
      // User cancelled native share
    }
  };

  const resetFilters = () => {
    setActiveSubject('all');
    setSearchQuery('');
    setShowAllGrid(false);
  };

  const handleCollapseGrid = () => {
    setShowAllGrid(false);
    if (gridTopRef.current) {
      const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      gridTopRef.current.scrollIntoView({
        behavior: reduced ? 'auto' : 'smooth',
        block: 'nearest',
      });
    }
  };

  return (
    <section
      id="concept-lab"
      aria-label="কনসেপ্ট ল্যাব"
      onKeyDown={handleKeyDown}
      tabIndex={0}
      className="max-w-6xl mx-auto bg-[#FBF8F1] border border-stone-200 border-t-4 border-t-amber-500 rounded-2xl p-4 sm:p-6 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-amber-200/80">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md bg-teal-800 text-white">
              <svg
                viewBox="0 0 16 16"
                fill="none"
                className="w-3.5 h-3.5 shrink-0"
                aria-hidden="true"
              >
                <rect x="2" y="2.5" width="12" height="11" rx="2" stroke="currentColor" strokeWidth="1.5" />
                <path d="M5 6h6M5 9.5h4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
              </svg>
              কনসেপ্ট ল্যাব
            </span>
            <span className="text-xs font-semibold text-stone-600">
              {toBnDigits(todayDate)} (ঢাকা সময়)
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold text-stone-900 m-0">
            কনসেপ্ট ল্যাব — নিয়ম, সঠিক প্রয়োগ ও সাধারণ ভুল
          </h1>
        </div>

        {/* Search Input */}
        <div className="relative w-full lg:w-72 shrink-0">
          <Search
            className="w-4 h-4 text-stone-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setShowAllGrid(false);
            }}
            placeholder="কনসেপ্ট, সূত্র বা টপিক খুঁজুন..."
            aria-label="কনসেপ্ট ল্যাবে খুঁজুন"
            className="w-full min-h-[44px] pl-9 pr-9 py-2 rounded-xl bg-white border border-stone-300 text-sm text-stone-900 placeholder:text-stone-500 focus:outline-none focus:border-teal-700"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label="সার্চ মুছুন"
              className="absolute right-1 top-1/2 -translate-y-1/2 w-9 h-9 inline-flex items-center justify-center rounded-lg text-stone-500 hover:text-stone-900 bg-transparent border-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Subject Filter Chips + Result Count */}
      <div className="py-3.5 border-b border-stone-200/80 flex flex-col gap-2.5">
        <div
          role="tablist"
          aria-label="বিষয় অনুযায়ী কনসেপ্ট ফিল্টার"
          className="flex flex-wrap items-center gap-2"
        >
          {SUBJECT_FILTERS.map((chip) => {
            const isActive = activeSubject === chip.key;
            const count = subjectCounts[chip.key] ?? 0;
            return (
              <button
                key={chip.key}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => {
                  setActiveSubject(chip.key);
                  setShowAllGrid(false);
                }}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs sm:text-sm font-bold border cursor-pointer transition-colors motion-reduce:transition-none inline-flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-teal-800 text-white border-teal-800'
                    : 'bg-white text-stone-800 border-stone-300 hover:border-teal-700 hover:bg-stone-50'
                }`}
              >
                <span>{chip.labelBn}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-md text-[11px] font-bold ${
                    isActive ? 'bg-teal-700 text-white' : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {toBnDigits(count)}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
          <span>
            {activeSubject === 'all' && !searchQuery.trim()
              ? `মোট ${toBnDigits(filteredConcepts.length)}টি যাচাইকৃত কনসেপ্ট`
              : `ফিল্টার অনুযায়ী ${toBnDigits(filteredConcepts.length)}টি কনসেপ্ট পাওয়া গেছে`}
          </span>
          {!isDailySelected && (
            <button
              type="button"
              onClick={() => selectConcept(dailyFeaturedId)}
              className="inline-flex items-center gap-1 text-xs font-bold text-teal-800 hover:underline bg-transparent border-0 p-0 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              আজকের কনসেপ্টে ফিরুন
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      <div className="pt-4 min-h-[420px]">
        {isLoading && allConcepts.length === 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4" aria-busy="true">
            <div className="lg:col-span-5 h-80 rounded-xl bg-stone-200/60 animate-pulse" />
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="h-44 rounded-xl bg-stone-200/60 animate-pulse" />
              <div className="h-44 rounded-xl bg-stone-200/60 animate-pulse" />
              <div className="h-44 rounded-xl bg-stone-200/60 animate-pulse" />
              <div className="h-44 rounded-xl bg-stone-200/60 animate-pulse" />
            </div>
          </div>
        ) : !featuredConcept ? (
          <div className="bg-white border border-stone-200 rounded-xl p-8 text-center">
            <p className="text-base font-bold text-stone-800 mb-2">
              {searchQuery.trim()
                ? `“${searchQuery.trim()}” অনুসন্ধানে কোনো কনসেপ্ট পাওয়া যায়নি।`
                : 'নির্বাচিত বিষয়ে এখনো কোনো কনসেপ্ট পাওয়া যায়নি।'}
            </p>
            <p className="text-sm text-stone-600 mb-4">
              অনুসন্ধানের শব্দ পরিবর্তন করে দেখুন অথবা সব বিষয়ের কনসেপ্ট দেখতে রিসেট করুন।
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-800 text-white font-bold text-sm border-0 cursor-pointer hover:bg-teal-700"
            >
              সব কনসেপ্ট দেখুন
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* LEFT: Selected / Daily Spotlight */}
            <article
              ref={spotlightTopRef}
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="lg:col-span-5 bg-white border-2 border-amber-400 rounded-2xl p-4 sm:p-5 flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {isDailySelected && (
                      <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-teal-800 text-white">
                        আজকের কনসেপ্ট
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md bg-teal-50 text-teal-900 border border-teal-200">
                      <span
                        className={`w-2 h-2 rounded-full ${SUBJECT_DOT_MAP[featuredConcept.subject]}`}
                        aria-hidden="true"
                      />
                      {SUBJECT_LABEL_MAP[featuredConcept.subject]}
                    </span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-amber-100 text-amber-950 border border-amber-300">
                      {getExamBadgeText(featuredConcept)}
                    </span>
                    {featuredConcept.repeatVerified && (
                      <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-emerald-50 text-emerald-900 border border-emerald-200">
                        বারবার আসে
                      </span>
                    )}
                  </div>

                  {filteredConcepts.length > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => cycleFeatured(-1)}
                        aria-label="পূর্ববর্তী কনসেপ্ট"
                        className="w-11 h-11 inline-flex items-center justify-center rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => cycleFeatured(1)}
                        aria-label="পরবর্তী কনসেপ্ট"
                        className="w-11 h-11 inline-flex items-center justify-center rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <h2 className="text-lg sm:text-xl font-extrabold text-stone-900 mb-2 leading-snug">
                  {featuredConcept.titleBn}
                </h2>

                <div className="my-2.5">
                  <MathKatexRenderer
                    content={`$$${featuredConcept.latex}$$`}
                    variant="light"
                    className="w-full"
                  />
                </div>

                <div className="flex items-start gap-2 text-sm text-stone-800 mb-3 bg-stone-50 border border-stone-200 rounded-xl p-3">
                  <Lightbulb className="w-4 h-4 text-teal-800 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-bold text-teal-900">কখন প্রয়োগ করবেন: </span>
                    <span>{featuredConcept.whenToUse}</span>
                  </div>
                </div>

                <div className="bg-[#FBF8F1] border border-amber-200 rounded-xl p-3 mb-3 text-sm">
                  <div className="font-bold text-stone-900 mb-1">
                    উদাহরণ: {featuredConcept.example.question}
                  </div>
                  <div className="text-teal-900 font-semibold">
                    সমাধান: {featuredConcept.example.solution}
                  </div>
                </div>

                <div className="flex items-start gap-2 text-xs sm:text-sm text-amber-950 bg-amber-50 border border-amber-300 rounded-xl p-3 mb-4">
                  <AlertTriangle
                    className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="font-bold">সাধারণ ভুল: </span>
                    <span>{featuredConcept.trap}</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveToNotebook(featuredConcept)}
                    disabled={savingId === featuredConcept.id}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {savedIds[featuredConcept.id] ? (
                      <BookmarkCheck className="w-4 h-4 text-teal-800" aria-hidden="true" />
                    ) : (
                      <Bookmark className="w-4 h-4 text-stone-700" aria-hidden="true" />
                    )}
                    <span>{savedIds[featuredConcept.id] ? 'সেভ হয়েছে' : 'নোটবুকে সেভ'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShareConcept(featuredConcept)}
                    aria-label="কনসেপ্ট শেয়ার করুন"
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-stone-700" aria-hidden="true" />
                    <span>শেয়ার</span>
                  </button>
                </div>

                <Link
                  href={featuredConcept.redirectUrl || '/prepare'}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-800 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 no-underline"
                >
                  <span>অনুশীলন করুন</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </article>

            {/* RIGHT: Grid of Next Concepts */}
            <div ref={gridTopRef} className="lg:col-span-7 flex flex-col gap-3">
              {visibleGridConcepts.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-xl p-6 text-center text-sm text-stone-700">
                  এই বিষয়ে আর কোনো অতিরিক্ত কনসেপ্ট নেই — বামের কার্ডে সম্পূর্ণ নিয়মটি দেখতে পারেন।
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {visibleGridConcepts.map((concept) => (
                    <article
                      key={concept.id}
                      className="bg-white border border-stone-200 hover:border-teal-700 rounded-2xl p-4 flex flex-col justify-between transition-colors motion-reduce:transition-none"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-900 border border-teal-200">
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${SUBJECT_DOT_MAP[concept.subject]}`}
                              aria-hidden="true"
                            />
                            {SUBJECT_LABEL_MAP[concept.subject]}
                          </span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-200">
                            {getExamBadgeText(concept)}
                          </span>
                        </div>

                        <h3 className="text-sm sm:text-base font-bold text-stone-900 mb-1.5 leading-snug">
                          {concept.titleBn}
                        </h3>

                        <div className="my-1.5">
                          <MathKatexRenderer
                            content={`$$${concept.latex}$$`}
                            variant="light"
                            className="w-full"
                          />
                        </div>

                        <p className="text-xs text-stone-700 mb-1.5 leading-relaxed">
                          <strong className="text-stone-900">কখন প্রয়োগ করবেন:</strong>{' '}
                          {concept.whenToUse}
                        </p>

                        <p className="text-xs text-teal-900 bg-[#FBF8F1] border border-amber-200/80 rounded-lg p-2 mb-1.5 leading-relaxed">
                          <strong>উদাহরণ:</strong> {concept.example.question} →{' '}
                          {concept.example.solution}
                        </p>

                        <p className="text-[11px] text-amber-950 mb-2 leading-relaxed">
                          <strong>সাধারণ ভুল:</strong> {concept.trap}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-stone-200/80 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSaveToNotebook(concept)}
                            disabled={savingId === concept.id}
                            aria-label={`${concept.titleBn} নোটবুকে সেভ করুন`}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-stone-50 hover:bg-stone-100 text-stone-800 border border-stone-200 cursor-pointer"
                          >
                            {savedIds[concept.id] ? (
                              <BookmarkCheck className="w-4 h-4 text-teal-800" aria-hidden="true" />
                            ) : (
                              <Bookmark className="w-4 h-4" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShareConcept(concept)}
                            aria-label={`${concept.titleBn} শেয়ার করুন`}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-stone-50 hover:bg-stone-100 text-stone-800 border border-stone-200 cursor-pointer"
                          >
                            <Share2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => selectConcept(concept.id, true)}
                          className="min-h-[44px] px-3 py-2 rounded-xl bg-stone-100 hover:bg-teal-800 hover:text-white text-stone-900 border border-stone-300 text-xs font-bold cursor-pointer transition-colors motion-reduce:transition-none"
                        >
                          বিস্তারিত দেখুন
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              )}

              {hiddenCount > 0 && (
                <div className="pt-1 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAllGrid(true)}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-white hover:bg-stone-50 text-teal-900 border border-teal-700 font-bold text-sm cursor-pointer"
                  >
                    আরও কনসেপ্ট দেখুন ({toBnDigits(hiddenCount)}টি)
                  </button>
                </div>
              )}

              {showAllGrid && gridConcepts.length > 4 && (
                <div className="pt-1 flex justify-center">
                  <button
                    type="button"
                    onClick={handleCollapseGrid}
                    className="min-h-[44px] px-5 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 font-bold text-xs cursor-pointer"
                  >
                    তালিকা সংক্ষিপ্ত করুন
                  </button>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Inline Guest Save Modal */}
      {guestSaveConcept && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="library-guest-save-dialog-title"
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setGuestSaveConcept(null)}
        >
          <div
            className="bg-[#FFF9EE] border border-[#C5A880] rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-xl text-[#1A2E2A]"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-bold text-[#0B5A54] mb-1">নোটবুকে সংরক্ষণ</p>
            <h3 id="library-guest-save-dialog-title" className="text-lg font-extrabold text-[#1A2E2A] mb-2">
              নোটবুকে সেভ করতে ফ্রি অ্যাকাউন্টে লগইন করুন
            </h3>
            <p className="text-xs sm:text-sm text-[#1A2E2A]/80 leading-relaxed mb-4">
              অনুশীলন সবার জন্য ফ্রি। শুধুমাত্র আপনার ব্যক্তিগত নোটবুকে{' '}
              <strong>“{guestSaveConcept.titleBn}”</strong> সংরক্ষণ করতে লগইন প্রয়োজন — লগইন শেষে স্বয়ংক্রিয়ভাবে সেভ হয়ে যাবে।
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setGuestSaveConcept(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-white hover:bg-stone-50 text-[#1A2E2A] border border-[#C5A880]/70 text-xs sm:text-sm font-bold cursor-pointer"
              >
                পরে সেভ করব
              </button>
              <Link
                href={`/login?callbackUrl=${encodeURIComponent(
                  `/concept-lab?concept=${encodeURIComponent(guestSaveConcept.id)}&pendingSave=${encodeURIComponent(
                    guestSaveConcept.id
                  )}`
                )}`}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0B5A54] hover:bg-[#0F766E] text-[#FFF9EE] text-xs sm:text-sm font-bold inline-flex items-center no-underline"
              >
                লগইন করে সেভ করুন
              </Link>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
