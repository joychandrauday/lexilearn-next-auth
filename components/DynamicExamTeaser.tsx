'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import {
  ArrowRight,
  Bookmark,
  BookmarkCheck,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  XCircle,
} from 'lucide-react';
import MathKatexRenderer from './math/MathKatexRenderer';
import { toBnDigits } from '../lib/bn-digits';
import { trackGa4Event } from '../lib/analytics/ga4';
import {
  ExamTrickDTO,
  SUBJECT_DOT_MAP,
  SUBJECT_LABEL_MAP,
  getDailyFeaturedIndex,
  getDhakaDateStr,
  pickDiverseSliderConcepts,
  validatePublicTrick,
} from '../lib/exam-tricks/helpers';
import { AUDITED_EXAM_TRICKS, TOP_6_FALLBACK_TRICKS } from '../lib/exam-tricks/seed-data';

const INITIAL_DATE = getDhakaDateStr();
const INITIAL_FEATURED_ID =
  AUDITED_EXAM_TRICKS[getDailyFeaturedIndex(AUDITED_EXAM_TRICKS.length, INITIAL_DATE)]?.id ||
  AUDITED_EXAM_TRICKS[0].id;

const MAX_SLIDER_CONCEPTS = 5;

function getExamSourceLabel(concept: ExamTrickDTO): string {
  if (!concept.practice && concept.examTags && concept.examTags.length > 0) {
    const first = concept.examTags[0];
    return first.year ? `${first.exam} ${first.year}` : first.exam;
  }
  return 'প্র্যাকটিস';
}

interface DynamicExamTeaserInitialData {
  concepts?: ExamTrickDTO[];
  featuredId?: string;
  date?: string;
  totalCount?: number;
  activeSubjectCount?: number;
}

export default function DynamicExamTeaser({
  initialData,
}: {
  initialData?: DynamicExamTeaserInitialData;
} = {}) {
  const router = useRouter();
  const { status: sessionStatus } = useSession();

  const hasInitial = Boolean(initialData?.concepts && initialData.concepts.length > 0);
  const [concepts, setConcepts] = useState<ExamTrickDTO[]>(
    hasInitial ? (initialData!.concepts as ExamTrickDTO[]) : AUDITED_EXAM_TRICKS
  );
  const [featuredId, setFeaturedId] = useState<string>(
    initialData?.featuredId || INITIAL_FEATURED_ID
  );
  const [todayDate, setTodayDate] = useState<string>(initialData?.date || INITIAL_DATE);
  const [totalCount, setTotalCount] = useState<number>(
    initialData?.totalCount ?? AUDITED_EXAM_TRICKS.length
  );
  const [activeSubjectCount, setActiveSubjectCount] = useState<number>(
    initialData?.activeSubjectCount ?? 5
  );
  const [isLoading, setIsLoading] = useState<boolean>(false);

  const [slideIndex, setSlideIndex] = useState<number>(0);
  const [answersById, setAnswersById] = useState<Record<string, number>>({});
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [guestSaveConcept, setGuestSaveConcept] = useState<ExamTrickDTO | null>(null);
  const autoSavedRef = useRef<boolean>(false);

  const touchStartXRef = useRef<number | null>(null);
  const viewedConceptsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (hasInitial) return;
    let isMounted = true;
    setIsLoading(true);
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
          setConcepts(clean);
          const resolvedDate = data.date || INITIAL_DATE;
          setTodayDate(resolvedDate);
          setTotalCount(typeof data.totalCount === 'number' ? data.totalCount : clean.length);
          const subjSet = new Set(clean.map((c) => c.subject));
          setActiveSubjectCount(
            typeof data.activeSubjectCount === 'number' ? data.activeSubjectCount : subjSet.size
          );
          if (data.featuredId && clean.some((t) => t.id === data.featuredId)) {
            setFeaturedId(data.featuredId);
          } else {
            const idx = getDailyFeaturedIndex(clean.length, resolvedDate);
            setFeaturedId(clean[idx].id);
          }
        }
      })
      .catch(() => {
        if (isMounted) {
          setConcepts((prev) => (prev.length > 0 ? prev : TOP_6_FALLBACK_TRICKS));
        }
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [hasInitial]);

  // Build ordered slider concepts: today's concept first, then 1 from each remaining subject (5 subjects total)
  const sliderConcepts = useMemo(
    () => pickDiverseSliderConcepts(concepts, featuredId, MAX_SLIDER_CONCEPTS),
    [concepts, featuredId]
  );

  // Last slide is the CTA slide to /concept-lab
  const totalSlides = sliderConcepts.length + 1;
  const isCtaSlide = slideIndex >= sliderConcepts.length;
  const currentConcept = !isCtaSlide ? sliderConcepts[slideIndex] : null;

  useEffect(() => {
    const id = currentConcept?.id;
    if (!id || viewedConceptsRef.current.has(id)) return;
    viewedConceptsRef.current.add(id);
    trackGa4Event('concept_view', { concept_id: id, source: 'home_slider' });
  }, [currentConcept?.id]);

  const goToSlide = (next: number) => {
    const clamped = ((next % totalSlides) + totalSlides) % totalSlides;
    setSlideIndex(clamped);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      goToSlide(slideIndex + 1);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      goToSlide(slideIndex - 1);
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
      goToSlide(diff > 0 ? slideIndex + 1 : slideIndex - 1);
    }
  };

  const handleSelectOption = (conceptId: string, optionIdx: number) => {
    if (answersById[conceptId] !== undefined) return;
    setAnswersById((prev) => ({ ...prev, [conceptId]: optionIdx }));
    const concept = concepts.find((c) => c.id === conceptId);
    trackGa4Event('concept_answer', {
      concept_id: conceptId,
      subject: concept?.subject || 'unknown',
      is_correct: concept ? optionIdx === concept.correctIndex : false,
    });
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
          subject: concept.subject === 'banking' ? 'math' : concept.subject,
          category: SUBJECT_LABEL_MAP[concept.subject],
          secondaryText: concept.plain,
          content: `কখন প্রয়োগ করবেন: ${concept.whenToUse}\nউদাহরণ: ${concept.example.question}\nসমাধান: ${concept.example.solution}`,
          mnemonic: `সাধারণ ভুল: ${concept.trapLine || concept.trap}`,
          tags: [SUBJECT_LABEL_MAP[concept.subject], 'কনসেপ্ট ল্যাব'],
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
      toast.success('কনসেপ্টটি আপনার স্টাডি নোটবুকে সেভ হয়েছে');
    } catch {
      toast.error('সেভ করা যায়নি, অনুগ্রহ করে আবার চেষ্টা করুন');
    } finally {
      setSavingId(null);
    }
  };

  useEffect(() => {
    if (sessionStatus !== 'authenticated' || autoSavedRef.current || concepts.length === 0) return;
    let targetId: string | null = null;
    try {
      const params = new URLSearchParams(window.location.search);
      targetId = params.get('pendingSave') || sessionStorage.getItem('owl-pending-concept-save');
    } catch {
      return;
    }
    if (!targetId) return;
    const match = concepts.find((c) => c.id === targetId);
    if (!match) return;
    autoSavedRef.current = true;
    const idx = sliderConcepts.findIndex((c) => c.id === match.id);
    if (idx >= 0) setSlideIndex(idx);
    persistConceptToNotebook(match);
  }, [sessionStatus, concepts, sliderConcepts]);

  const handleSaveConcept = async (concept: ExamTrickDTO) => {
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

  return (
    <section
      id="concept-lab"
      aria-label="কনসেপ্ট ল্যাব"
      onKeyDown={handleKeyDown}
      tabIndex={0}
      className="max-w-5xl mx-auto mb-10 rounded-2xl overflow-hidden border border-[#C5A880]/60 bg-[#FFF9EE] shadow-sm text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F766E]"
    >
      <span id="trick-library" className="sr-only" />

      {/* Owl Mark Brand Banner (#FF005A premium gradient, gold #C5A880 border) */}
      <div className="bg-gradient-to-br from-[#8F0032] via-[#CC0047] to-[#FF005A] border-b border-[#C5A880]/70 px-5 py-4 sm:px-7 sm:py-5 text-[#FFF9EE]">
        <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-3">
          <div>
            <p className="text-xs font-bold tracking-wide text-[#FFE6B8] mb-1">
              কনসেপ্ট ল্যাব · প্রতিদিন নতুন নিয়ম · {toBnDigits(todayDate)}
            </p>
            <h2 className="text-xl sm:text-2xl font-extrabold text-[#FFF9EE] leading-tight m-0">
              একটি নিয়ম, সঠিক প্রয়োগ।
            </h2>
            <p className="text-xs sm:text-sm text-[#FFF0F5] mt-1 mb-0">
              ১০ সেকেন্ডে নিয়মটি যাচাই করুন — পরীক্ষার হলে সাধারণ ভুল এড়ান।
            </p>
          </div>

          <div className="flex items-center gap-3 text-xs font-semibold text-[#FFF9EE]">
            <span>{toBnDigits(totalCount)}টি কনসেপ্ট</span>
            <span aria-hidden="true" className="text-[#FFE6B8]">
              ·
            </span>
            <span>{toBnDigits(activeSubjectCount)}টি বিষয়</span>
          </div>
        </div>
      </div>

      {/* Cream Body (#FFF9EE) with Reserved Height for CLS 0 */}
      <div
        onTouchStart={handleTouchStart}
        onTouchEnd={handleTouchEnd}
        className="p-4 sm:p-6 min-h-[390px] flex flex-col justify-between text-[#1A2E2A]"
      >
        {isLoading && concepts.length === 0 ? (
          <div className="space-y-4" aria-busy="true">
            <div className="h-5 w-44 bg-[#C5A880]/25 rounded animate-pulse" />
            <div className="h-14 w-full bg-[#C5A880]/20 rounded-xl animate-pulse" />
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <div className="h-11 bg-[#C5A880]/20 rounded-xl animate-pulse" />
              <div className="h-11 bg-[#C5A880]/20 rounded-xl animate-pulse" />
              <div className="h-11 bg-[#C5A880]/20 rounded-xl animate-pulse" />
              <div className="h-11 bg-[#C5A880]/20 rounded-xl animate-pulse" />
            </div>
          </div>
        ) : isCtaSlide || !currentConcept ? (
          /* Final Slide CTA to /concept-lab */
          <div className="py-10 px-4 text-center flex flex-col items-center justify-center flex-1">
            <p className="text-xs font-bold text-[#0B5A54] uppercase tracking-wide mb-2">
              কনসেপ্ট ল্যাব আর্কাইভ
            </p>
            <h3 className="text-xl sm:text-2xl font-extrabold text-[#1A2E2A] mb-2">
              সব {toBnDigits(totalCount)}টি কনসেপ্ট ও উদাহরণ একসাথে দেখুন
            </h3>
            <p className="text-sm text-[#1A2E2A]/80 max-w-lg mb-6">
              গণিত, ব্যাংকিং, ইংরেজি, বাংলা ও সাধারণ জ্ঞানের প্রতিটি নিয়ম কখন প্রয়োগ করবেন এবং সাধারণ ভুল কোথায় হয় তা বিস্তারিত পড়ুন।
            </p>
            <Link
              href="/concept-lab"
              className="min-h-[44px] px-6 py-3 rounded-xl bg-[#0B5A54] hover:bg-[#0F766E] text-[#FFF9EE] text-sm font-bold inline-flex items-center gap-2 no-underline transition-colors motion-reduce:transition-none"
            >
              <span>সব কনসেপ্ট দেখুন</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        ) : (
          /* Active Concept Interactive Slide */
          <div>
            {/* Meta Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold text-[#1A2E2A]">
                {slideIndex === 0 && (
                  <span className="text-[#0B5A54]">আজকের কনসেপ্ট ·</span>
                )}
                <span className="inline-flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${SUBJECT_DOT_MAP[currentConcept.subject]}`}
                    aria-hidden="true"
                  />
                  {SUBJECT_LABEL_MAP[currentConcept.subject]}
                </span>
                <span aria-hidden="true" className="text-[#C5A880]">
                  ·
                </span>
                <span className="text-[#1A2E2A]/75 font-semibold">
                  {getExamSourceLabel(currentConcept)}
                </span>
                {currentConcept.repeatVerified && (
                  <span className="text-[#0B5A54] font-bold">· বারবার আসে</span>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleSaveConcept(currentConcept)}
                disabled={savingId === currentConcept.id}
                aria-label="নোটবুকে সেভ করুন"
                className="min-h-[44px] px-3 py-1.5 rounded-lg bg-white hover:bg-stone-50 text-[#1A2E2A] border border-[#C5A880]/70 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {savedIds[currentConcept.id] ? (
                  <BookmarkCheck className="w-4 h-4 text-[#0B5A54]" aria-hidden="true" />
                ) : (
                  <Bookmark className="w-4 h-4 text-[#1A2E2A]/70" aria-hidden="true" />
                )}
                <span>{savedIds[currentConcept.id] ? 'সেভ হয়েছে' : 'নোটবুকে সেভ'}</span>
              </button>
            </div>

            <h3 className="text-lg sm:text-xl font-extrabold text-[#1A2E2A] mb-2 leading-snug">
              {currentConcept.titleBn}
            </h3>

            {/* Formula + Worked Number Example Strip */}
            {(() => {
              const hideSolutionUntilAnswered =
                Boolean(currentConcept.hookQuestion) &&
                answersById[currentConcept.id] === undefined;
              return (
                <div className="bg-white border border-[#C5A880]/60 rounded-xl px-4 py-2.5 mb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                  <div className="min-w-0">
                    <MathKatexRenderer
                      content={`$$${currentConcept.latex}$$`}
                      variant="quiet"
                      className="w-full"
                    />
                  </div>
                  <div className="text-xs text-[#1A2E2A]/80 sm:text-right shrink-0 border-t sm:border-t-0 sm:border-l border-[#C5A880]/40 pt-1.5 sm:pt-0 sm:pl-3 max-w-sm">
                    <span className="font-bold text-[#0B5A54]">উদাহরণ: </span>
                    <span>
                      {hideSolutionUntilAnswered
                        ? 'নিচের প্রশ্নটি সমাধান করলে উদাহরণের সমাধান দেখা যাবে'
                        : currentConcept.example.solution}
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* Interactive 10-second Try-It */}
            {(() => {
              // Never fall back to the worked example question here: its
              // solution is already visible above, which would spoil the answer.
              if (!currentConcept.hookQuestion) return null;
              const picked = answersById[currentConcept.id];
              const isAnswered = picked !== undefined;
              const correctIdx =
                typeof currentConcept.correctIndex === 'number' ? currentConcept.correctIndex : 0;
              const isCorrect = isAnswered && picked === correctIdx;
              const opts =
                Array.isArray(currentConcept.options) && currentConcept.options.length >= 2
                  ? currentConcept.options
                  : null;

              return (
                <div className="mb-4">
                  <p className="text-sm sm:text-base font-bold text-[#1A2E2A] mb-2.5">
                    {currentConcept.hookQuestion}
                  </p>

                  {opts && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      {opts.map((opt, idx) => {
                        const isThisPicked = picked === idx;
                        const isRightOption = idx === correctIdx;
                        let btnCls =
                          'bg-white hover:bg-[#FFF9EE] text-[#1A2E2A] border-[#C5A880]/80 hover:border-[#0B5A54]';
                        if (isAnswered) {
                          if (isRightOption) {
                            btnCls =
                              'bg-emerald-50 text-emerald-950 border-emerald-700 ring-1 ring-emerald-700';
                          } else if (isThisPicked) {
                            btnCls = 'bg-rose-50 text-rose-950 border-rose-500';
                          } else {
                            btnCls = 'bg-stone-100/70 text-stone-500 border-stone-200';
                          }
                        }

                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={isAnswered}
                            onClick={() => handleSelectOption(currentConcept.id, idx)}
                            className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold text-left flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default transition-colors motion-reduce:transition-none ${btnCls}`}
                          >
                            <span className="truncate">{opt}</span>
                            {isAnswered && isRightOption && (
                              <CheckCircle2
                                className="w-4 h-4 text-emerald-700 shrink-0"
                                aria-hidden="true"
                              />
                            )}
                            {isAnswered && isThisPicked && !isRightOption && (
                              <XCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {isAnswered && (
                    <div
                      role="status"
                      className={`mt-3 rounded-xl border p-3 text-xs sm:text-sm transition-opacity motion-reduce:transition-none ${
                        isCorrect
                          ? 'bg-emerald-50/90 border-emerald-300 text-[#1A2E2A]'
                          : 'bg-amber-50 border-amber-300 text-[#1A2E2A]'
                      }`}
                    >
                      <p className="font-bold mb-1">
                        {isCorrect ? 'সঠিক উত্তর!' : 'সঠিক উত্তরটি দেখুন:'}{' '}
                        <span className="font-normal">
                          {currentConcept.whyLine || currentConcept.example.solution}
                        </span>
                      </p>
                      <p className="text-amber-950 mb-0">
                        <strong>সাধারণ ভুল:</strong>{' '}
                        {currentConcept.trapLine || currentConcept.trap}
                      </p>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        )}

        {/* Slider Controls + Primary/Secondary CTA Row */}
        <div className="pt-3 border-t border-[#C5A880]/45 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          {/* Primary & Secondary CTAs (hide primary on final CTA slide to avoid duplicate button) */}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {!isCtaSlide && (
              <Link
                href="/concept-lab"
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B5A54] hover:bg-[#0F766E] text-[#FFF9EE] text-sm font-bold inline-flex items-center gap-2 no-underline transition-colors motion-reduce:transition-none"
              >
                <span>সব কনসেপ্ট দেখুন</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            )}

            <Link
              href="/daily-10"
              className="min-h-[44px] inline-flex items-center text-sm font-bold text-[#0B5A54] hover:text-[#0F766E] underline underline-offset-4 decoration-[#0B5A54]/40 hover:decoration-[#0B5A54]"
            >
              আজকের ১০ প্রশ্নে প্রয়োগ করুন
            </Link>
          </div>

          {/* Manual Slider Arrows + Dots */}
          <div className="flex items-center justify-between sm:justify-end gap-1.5">
            <button
              type="button"
              onClick={() => goToSlide(slideIndex - 1)}
              aria-label="পূর্ববর্তী কনসেপ্ট"
              className="w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white hover:bg-stone-50 text-[#1A2E2A] border border-[#C5A880]/70 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-0.5" role="tablist" aria-label="কনসেপ্ট স্লাইড">
              {Array.from({ length: totalSlides }).map((_, i) => {
                const active = i === slideIndex;
                return (
                  <button
                    key={i}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-label={`স্লাইড ${toBnDigits(i + 1)}`}
                    onClick={() => goToSlide(i)}
                    className="min-w-[44px] min-h-[44px] inline-flex items-center justify-center bg-transparent border-0 cursor-pointer"
                  >
                    <span
                      className={`block h-2 rounded-full transition-all motion-reduce:transition-none ${
                        active ? 'w-5 bg-[#0B5A54]' : 'w-2 bg-[#C5A880]/70 hover:bg-[#0B5A54]/50'
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => goToSlide(slideIndex + 1)}
              aria-label="পরবর্তী কনসেপ্ট"
              className="w-11 h-11 inline-flex items-center justify-center rounded-xl bg-white hover:bg-stone-50 text-[#1A2E2A] border border-[#C5A880]/70 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Inline Guest Save Modal (keeps visitor in place without forced redirect) */}
      {guestSaveConcept && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-save-dialog-title"
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
          onClick={() => setGuestSaveConcept(null)}
        >
          <div
            className="bg-[#FFF9EE] border border-[#C5A880] rounded-2xl max-w-md w-full p-5 sm:p-6 shadow-xl text-[#1A2E2A]"
            onClick={(e) => e.stopPropagation()}
          >
            <p className="text-xs font-bold text-[#0B5A54] mb-1">নোটবুকে সংরক্ষণ</p>
            <h3 id="guest-save-dialog-title" className="text-lg font-extrabold text-[#1A2E2A] mb-2">
              নোটবুকে সেভ করতে ফ্রি অ্যাকাউন্টে লগইন করুন
            </h3>
            <p className="text-xs sm:text-sm text-[#1A2E2A]/80 leading-relaxed mb-4">
              অনুশীলন ও কুইজ সবার জন্য ফ্রি। শুধুমাত্র আপনার ব্যক্তিগত নোটবুকে{' '}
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
                  `/?pendingSave=${encodeURIComponent(guestSaveConcept.id)}#concept-lab`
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
