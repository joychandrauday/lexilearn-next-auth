'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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
  Search,
  Share2,
  Sparkles,
  X,
} from 'lucide-react';
import MathKatexRenderer from './math/MathKatexRenderer';
import { toBnDigits } from '../lib/bn-digits';
import {
  ExamTrickDTO,
  ExamTrickSubject,
  SUBJECT_FILTERS,
  SUBJECT_LABEL_MAP,
  getDailyFeaturedIndex,
  getDhakaDateStr,
  validatePublicTrick,
} from '../lib/exam-tricks/helpers';
import { AUDITED_EXAM_TRICKS, TOP_6_FALLBACK_TRICKS } from '../lib/exam-tricks/seed-data';

const INITIAL_DATE = getDhakaDateStr();
const INITIAL_FEATURED_ID =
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

function getExamBadgeText(trick: ExamTrickDTO): string {
  if (!trick.practice && trick.examTags && trick.examTags.length > 0) {
    const first = trick.examTags[0];
    return first.year ? `${first.exam} ${first.year}` : first.exam;
  }
  return 'প্র্যাকটিস';
}

export default function DynamicExamTeaser() {
  const router = useRouter();
  const { status: sessionStatus } = useSession();

  const [allTricks, setAllTricks] = useState<ExamTrickDTO[]>(AUDITED_EXAM_TRICKS);
  const [featuredId, setFeaturedId] = useState<string>(INITIAL_FEATURED_ID);
  const [todayDate, setTodayDate] = useState<string>(INITIAL_DATE);
  const [activeSubject, setActiveSubject] = useState<'all' | ExamTrickSubject>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAllGrid, setShowAllGrid] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);

  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    fetch('/api/exam-tricks')
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error(`HTTP ${res.status}`))))
      .then((data) => {
        if (!isMounted || !data?.success || !Array.isArray(data.tricks)) return;
        const clean: ExamTrickDTO[] = [];
        for (const raw of data.tricks) {
          const valid = validatePublicTrick(raw);
          if (valid) clean.push(valid);
        }
        if (clean.length > 0) {
          setAllTricks(clean);
          if (data.date) setTodayDate(data.date);
          if (data.featuredId && clean.some((t) => t.id === data.featuredId)) {
            setFeaturedId(data.featuredId);
          } else {
            const idx = getDailyFeaturedIndex(clean.length, data.date || INITIAL_DATE);
            setFeaturedId(clean[idx].id);
          }
        }
      })
      .catch((err) => {
        console.warn('[TrickLibrary] API fetch failed, using cached top tricks:', err);
        if (isMounted) {
          setAllTricks((prev) => (prev.length > 0 ? prev : TOP_6_FALLBACK_TRICKS));
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const subjectCounts = useMemo(() => computeSubjectCounts(allTricks), [allTricks]);

  const filteredTricks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allTricks.filter((t) => {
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
  }, [allTricks, activeSubject, searchQuery]);

  const featuredTrick = useMemo(() => {
    if (filteredTricks.length === 0) return null;
    return filteredTricks.find((t) => t.id === featuredId) || filteredTricks[0];
  }, [filteredTricks, featuredId]);

  const gridTricks = useMemo(() => {
    if (!featuredTrick) return [];
    return filteredTricks.filter((t) => t.id !== featuredTrick.id);
  }, [filteredTricks, featuredTrick]);

  const visibleGridTricks = showAllGrid ? gridTricks : gridTricks.slice(0, 4);
  const hiddenCount = Math.max(0, gridTricks.length - visibleGridTricks.length);

  const cycleFeatured = (delta: number) => {
    if (filteredTricks.length <= 1 || !featuredTrick) return;
    const idx = filteredTricks.findIndex((t) => t.id === featuredTrick.id);
    const nextIdx = (idx + delta + filteredTricks.length) % filteredTricks.length;
    setFeaturedId(filteredTricks[nextIdx].id);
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

  const handleSaveToNotebook = async (trick: ExamTrickDTO) => {
    if (sessionStatus !== 'authenticated') {
      toast.info('নোটবুকে সেভ করতে অনুগ্রহ করে লগইন করুন');
      router.push(`/login?callbackUrl=${encodeURIComponent('/#trick-library')}`);
      return;
    }

    setSavingId(trick.id);
    try {
      const res = await fetch('/api/user/notebook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: trick.titleBn,
          itemType: 'rule',
          subject: trick.subject === 'banking' ? 'math' : trick.subject,
          category: SUBJECT_LABEL_MAP[trick.subject],
          secondaryText: trick.plain,
          content: `কখন ব্যবহার করবেন: ${trick.whenToUse}\nউদাহরণ: ${trick.example.question}\nসমাধান: ${trick.example.solution}`,
          mnemonic: `ফাঁদ: ${trick.trap}`,
          tags: [SUBJECT_LABEL_MAP[trick.subject], getExamBadgeText(trick)],
          targetExam: 'BCS / Bank',
        }),
      });
      if (res.status === 401) {
        toast.info('নোটবুকে সেভ করতে অনুগ্রহ করে লগইন করুন');
        router.push(`/login?callbackUrl=${encodeURIComponent('/#trick-library')}`);
        return;
      }
      if (!res.ok) throw new Error('Save failed');
      setSavedIds((prev) => ({ ...prev, [trick.id]: true }));
      toast.success('ট্রিকটি আপনার স্টাডি নোটবুকে সেভ হয়েছে');
    } catch {
      toast.error('সেভ করা যায়নি, অনুগ্রহ করে আবার চেষ্টা করুন');
    } finally {
      setSavingId(null);
    }
  };

  const handleShareTrick = async (trick: ExamTrickDTO) => {
    const shareText = `${trick.titleBn}\nসূত্র: ${trick.plain}\nকখন ব্যবহার করবেন: ${trick.whenToUse}\nসতর্কতা: ${trick.trap}\nhttps://growwithowl.com/#trick-library`;
    try {
      if (typeof navigator !== 'undefined' && navigator.share) {
        await navigator.share({
          title: `${trick.titleBn} | OwlPrep`,
          text: shareText,
          url: 'https://growwithowl.com/#trick-library',
        });
        return;
      }
      if (typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(shareText);
        toast.success('ট্রিকটি ক্লিপবোর্ডে কপি করা হয়েছে');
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

  return (
    <section
      id="trick-library"
      aria-label="পরীক্ষার ট্রিক লাইব্রেরি"
      onKeyDown={handleKeyDown}
      tabIndex={0}
      className="max-w-6xl mx-auto mb-10 bg-[#FBF8F1] border border-stone-200 border-t-4 border-t-amber-500 rounded-2xl p-4 sm:p-6 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700"
    >
      {/* Header Row */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4 pb-4 border-b border-amber-200/80">
        <div>
          <div className="flex flex-wrap items-center gap-2 mb-1">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-md bg-teal-800 text-white">
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              আজকের ট্রিক
            </span>
            <span className="text-xs font-semibold text-stone-600">
              {toBnDigits(todayDate)} (ঢাকা সময়)
            </span>
          </div>
          <h2 className="text-xl sm:text-2xl font-extrabold text-stone-900 m-0">
            ট্রিক লাইব্রেরি — দ্রুত সমাধান ও পরীক্ষায় ফাঁদ এড়ানোর কৌশল
          </h2>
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
            placeholder="ট্রিক, সূত্র বা টপিক খুঁজুন..."
            aria-label="ট্রিক লাইব্রেরিতে খুঁজুন"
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

      {/* Subject Filter Chips */}
      <div
        role="tablist"
        aria-label="বিষয় অনুযায়ী ট্রিক ফিল্টার"
        className="flex flex-wrap items-center gap-2 py-3.5 border-b border-stone-200/80"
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

      {/* Main Content Area (reserved min-height prevents CLS) */}
      <div className="pt-4 min-h-[420px]">
        {isLoading && allTricks.length === 0 ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4" aria-busy="true">
            <div className="lg:col-span-5 h-80 rounded-xl bg-stone-200/60 animate-pulse" />
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="h-44 rounded-xl bg-stone-200/60 animate-pulse" />
              <div className="h-44 rounded-xl bg-stone-200/60 animate-pulse" />
              <div className="h-44 rounded-xl bg-stone-200/60 animate-pulse" />
              <div className="h-44 rounded-xl bg-stone-200/60 animate-pulse" />
            </div>
          </div>
        ) : !featuredTrick ? (
          <div className="bg-white border border-stone-200 rounded-xl p-8 text-center">
            <p className="text-base font-bold text-stone-800 mb-2">
              এই ফিল্টারে কোনো ট্রিক পাওয়া যায়নি।
            </p>
            <p className="text-sm text-stone-600 mb-4">
              অনুগ্রহ করে অন্য বিষয় বেছে নিন অথবা সার্চ শব্দ পরিবর্তন করে দেখুন।
            </p>
            <button
              type="button"
              onClick={resetFilters}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-teal-800 text-white font-bold text-sm border-0 cursor-pointer hover:bg-teal-700"
            >
              সব ট্রিক দেখুন
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* LEFT: Featured Daily Trick Spotlight */}
            <article
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="lg:col-span-5 bg-white border-2 border-amber-400 rounded-2xl p-4 sm:p-5 flex flex-col justify-between"
            >
              <div>
                {/* Top Meta + Manual Prev/Next */}
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-teal-50 text-teal-900 border border-teal-200">
                      {SUBJECT_LABEL_MAP[featuredTrick.subject]}
                    </span>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-md bg-amber-100 text-amber-950 border border-amber-300">
                      {getExamBadgeText(featuredTrick)}
                    </span>
                  </div>

                  {filteredTricks.length > 1 && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => cycleFeatured(-1)}
                        aria-label="পূর্ববর্তী ট্রিক"
                        className="w-11 h-11 inline-flex items-center justify-center rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 cursor-pointer"
                      >
                        <ChevronLeft className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => cycleFeatured(1)}
                        aria-label="পরবর্তী ট্রিক"
                        className="w-11 h-11 inline-flex items-center justify-center rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 border border-stone-300 cursor-pointer"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                <h3 className="text-lg sm:text-xl font-extrabold text-stone-900 mb-2 leading-snug">
                  {featuredTrick.titleBn}
                </h3>

                {/* Formula inset */}
                <div className="my-2.5">
                  <MathKatexRenderer
                    content={`$$${featuredTrick.latex}$$`}
                    variant="light"
                    className="w-full"
                  />
                </div>

                {/* When to use */}
                <div className="flex items-start gap-2 text-sm text-stone-800 mb-3 bg-stone-50 border border-stone-200 rounded-xl p-3">
                  <Lightbulb className="w-4 h-4 text-teal-800 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <span className="font-bold text-teal-900">কখন ব্যবহার করবেন: </span>
                    <span>{featuredTrick.whenToUse}</span>
                  </div>
                </div>

                {/* Worked Example */}
                <div className="bg-[#FBF8F1] border border-amber-200 rounded-xl p-3 mb-3 text-sm">
                  <div className="font-bold text-stone-900 mb-1">
                    উদাহরণ: {featuredTrick.example.question}
                  </div>
                  <div className="text-teal-900 font-semibold">
                    সমাধান: {featuredTrick.example.solution}
                  </div>
                </div>

                {/* Common Trap */}
                <div className="flex items-start gap-2 text-xs sm:text-sm text-amber-950 bg-amber-50 border border-amber-300 rounded-xl p-3 mb-4">
                  <AlertTriangle
                    className="w-4 h-4 text-amber-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <span className="font-bold">সাধারণ ফাঁদ: </span>
                    <span>{featuredTrick.trap}</span>
                  </div>
                </div>
              </div>

              {/* Actions */}
              <div className="pt-3 border-t border-stone-200 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleSaveToNotebook(featuredTrick)}
                    disabled={savingId === featuredTrick.id}
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    {savedIds[featuredTrick.id] ? (
                      <BookmarkCheck className="w-4 h-4 text-teal-800" aria-hidden="true" />
                    ) : (
                      <Bookmark className="w-4 h-4 text-stone-700" aria-hidden="true" />
                    )}
                    <span>{savedIds[featuredTrick.id] ? 'সেভ হয়েছে' : 'নোটবুকে সেভ'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleShareTrick(featuredTrick)}
                    aria-label="ট্রিক শেয়ার করুন"
                    className="min-h-[44px] px-3 py-2 rounded-xl bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-stone-700" aria-hidden="true" />
                    <span>শেয়ার</span>
                  </button>
                </div>

                <Link
                  href={featuredTrick.redirectUrl || '/prepare'}
                  className="min-h-[44px] px-4 py-2 rounded-xl bg-teal-800 hover:bg-teal-700 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 no-underline"
                >
                  <span>অনুশীলন করুন</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </article>

            {/* RIGHT: Grid of Next Tricks */}
            <div className="lg:col-span-7 flex flex-col gap-3">
              {visibleGridTricks.length === 0 ? (
                <div className="bg-white border border-stone-200 rounded-xl p-6 text-center text-sm text-stone-700">
                  এই বিষয়ে আর কোনো অতিরিক্ত ট্রিক নেই — বামের কার্ডে সম্পূর্ণ ট্রিকটি দেখতে পারেন।
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {visibleGridTricks.map((trick) => (
                    <article
                      key={trick.id}
                      className="bg-white border border-stone-200 hover:border-teal-700 rounded-2xl p-4 flex flex-col justify-between transition-colors motion-reduce:transition-none"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 mb-2">
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-teal-50 text-teal-900 border border-teal-200">
                            {SUBJECT_LABEL_MAP[trick.subject]}
                          </span>
                          <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-100 text-amber-950 border border-amber-200">
                            {getExamBadgeText(trick)}
                          </span>
                        </div>

                        <h3 className="text-sm sm:text-base font-bold text-stone-900 mb-1.5 leading-snug">
                          <button
                            type="button"
                            onClick={() => setFeaturedId(trick.id)}
                            className="text-left bg-transparent border-0 p-0 text-stone-900 hover:text-teal-800 cursor-pointer font-bold"
                          >
                            {trick.titleBn}
                          </button>
                        </h3>

                        <div className="my-1.5">
                          <MathKatexRenderer
                            content={`$$${trick.latex}$$`}
                            variant="light"
                            className="w-full"
                          />
                        </div>

                        <p className="text-xs text-stone-700 mb-1.5 leading-relaxed">
                          <strong className="text-stone-900">কখন:</strong> {trick.whenToUse}
                        </p>

                        <p className="text-xs text-teal-900 bg-[#FBF8F1] border border-amber-200/80 rounded-lg p-2 mb-1.5 leading-relaxed">
                          <strong>উদাহরণ:</strong> {trick.example.question} → {trick.example.solution}
                        </p>

                        <p className="text-[11px] text-amber-950 mb-2 leading-relaxed">
                          <strong>ফাঁদ:</strong> {trick.trap}
                        </p>
                      </div>

                      <div className="pt-2 border-t border-stone-200/80 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => handleSaveToNotebook(trick)}
                            disabled={savingId === trick.id}
                            aria-label={`${trick.titleBn} নোটবুকে সেভ করুন`}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-stone-50 hover:bg-stone-100 text-stone-800 border border-stone-200 cursor-pointer"
                          >
                            {savedIds[trick.id] ? (
                              <BookmarkCheck className="w-4 h-4 text-teal-800" aria-hidden="true" />
                            ) : (
                              <Bookmark className="w-4 h-4" aria-hidden="true" />
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleShareTrick(trick)}
                            aria-label={`${trick.titleBn} শেয়ার করুন`}
                            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl bg-stone-50 hover:bg-stone-100 text-stone-800 border border-stone-200 cursor-pointer"
                          >
                            <Share2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>

                        <button
                          type="button"
                          onClick={() => setFeaturedId(trick.id)}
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
                    আরও ট্রিক দেখুন ({toBnDigits(hiddenCount)}টি)
                  </button>
                </div>
              )}

              {showAllGrid && gridTricks.length > 4 && (
                <div className="pt-1 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setShowAllGrid(false)}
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
    </section>
  );
}
