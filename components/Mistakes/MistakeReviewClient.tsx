'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  ArrowRight,
  CheckCircle2,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { toBnDigits } from '@/lib/bn-digits';
import { trackGa4Event } from '@/lib/analytics/ga4';
import { askOwlAI, publishOwlContext } from '@/lib/ai/page-context';

interface DueItem {
  mistakeId: string;
  itemType: string;
  question: string;
  options: string[];
  variantSourceId: string | null;
  variantUsed: boolean;
  topicLabelBn: string;
  intervalDays: number;
  repetitions: number;
  failureCount: number;
}

interface ReviewFeedback {
  isCorrect: boolean;
  correctAnswer: string;
  explanationBn: string;
  nextIntervalDays: number;
  repetitions: number;
}

const OPTION_LETTERS = ['ক', 'খ', 'গ', 'ঘ'];

export default function MistakeReviewClient() {
  const { status } = useSession();
  const [loading, setLoading] = useState(true);
  const [guest, setGuest] = useState(false);
  const [dueCount, setDueCount] = useState(0);
  const [items, setItems] = useState<DueItem[]>([]);
  const [idx, setIdx] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<ReviewFeedback | null>(null);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [finished, setFinished] = useState(false);
  const dueViewTrackedRef = useRef(false);

  const loadDue = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/mistakes/due', { cache: 'no-store' });
      const data = await res.json();
      if (data?.guest) {
        setGuest(true);
        setItems([]);
        setDueCount(0);
        return;
      }
      setGuest(false);
      const list: DueItem[] = data?.items || [];
      setItems(list);
      setDueCount(data?.dueCount || 0);
      setIdx(0);
      setSelected(null);
      setFeedback(null);
      setFinished(false);
      setReviewedCount(0);
      setCorrectCount(0);
      if (!dueViewTrackedRef.current) {
        dueViewTrackedRef.current = true;
        trackGa4Event('mistake_due_view', {
          due_count: data?.dueCount || 0,
          source: 'review_session',
        });
      }
    } catch {
      toast.error('রিভিশন সেশন লোড করা যায়নি');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === 'loading') return;
    void loadDue();
  }, [status, loadDue]);

  const current = items[idx] || null;

  useEffect(() => {
    if (!current || finished) {
      publishOwlContext(null);
      return;
    }
    publishOwlContext({
      route: '/mistakes/review',
      surface: 'mistake_review',
      topicLabelBn: current.topicLabelBn,
      entity: {
        type: 'mistake',
        id: current.mistakeId,
        title: current.question.slice(0, 120),
        question: current.question,
        options: current.options,
        userSelected: selected || undefined,
        correctAnswer: feedback?.correctAnswer,
        explanation: feedback?.explanationBn,
        isRevealed: Boolean(feedback),
      },
    });
    return () => {
      publishOwlContext(null);
    };
  }, [current, finished, selected, feedback]);

  const submitAnswer = async (payload: { selectedOption?: string; selfPassed?: boolean }) => {
    if (!current || submitting || feedback) return;
    setSubmitting(true);
    if (payload.selectedOption) setSelected(payload.selectedOption);
    try {
      const res = await fetch('/api/mistakes/due', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mistakeId: current.mistakeId,
          variantSourceId: current.variantSourceId,
          ...payload,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data?.error || 'উত্তর যাচাই করা যায়নি');
        return;
      }
      setFeedback({
        isCorrect: Boolean(data.isCorrect),
        correctAnswer: String(data.correctAnswer || ''),
        explanationBn: String(data.explanationBn || ''),
        nextIntervalDays: Number(data.nextIntervalDays || 1),
        repetitions: Number(data.repetitions || 0),
      });
      const nextReviewed = reviewedCount + 1;
      const nextCorrect = correctCount + (data.isCorrect ? 1 : 0);
      setReviewedCount(nextReviewed);
      setCorrectCount(nextCorrect);

      if (idx + 1 >= items.length) {
        trackGa4Event('mistake_review_complete', {
          reviewed_count: nextReviewed,
          correct_count: nextCorrect,
          action: 'session_complete',
        });
      }
    } catch {
      toast.error('রিভিশন সেভ করা যায়নি');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNext = () => {
    if (idx + 1 >= items.length) {
      setFinished(true);
      return;
    }
    setIdx((i) => i + 1);
    setSelected(null);
    setFeedback(null);
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <div className="rounded-3xl border border-line bg-white p-6 min-h-[260px] animate-pulse space-y-4">
          <div className="h-5 w-44 bg-slate-200 rounded-full" />
          <div className="h-8 w-3/4 bg-slate-200 rounded-xl" />
          <div className="h-24 w-full bg-slate-100 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (guest) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-primary-tint border border-teal-200 text-primary flex items-center justify-center mx-auto">
          <RotateCcw className="w-6 h-6" aria-hidden="true" />
        </div>
        <h1 className="text-2xl font-black text-ink m-0">ভুলের রিভিশন সেশন</h1>
        <p className="text-sm text-muted m-0">
          আগে ভুল করা প্রশ্নগুলো নির্দিষ্ট দিন পরপর পুনরায় অনুশীলন করতে আপনার অ্যাকাউন্টে লগইন করুন।
        </p>
        <Link
          href="/login?callbackUrl=/mistakes/review"
          className="inline-flex items-center rounded-xl bg-primary px-6 py-3 text-sm font-black text-white no-underline hover:bg-primary-dark"
        >
          লগইন করুন →
        </Link>
      </div>
    );
  }

  if (items.length === 0 || finished) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-12">
        <div className="rounded-3xl border border-line bg-white p-6 sm:p-8 text-center space-y-4 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-700 flex items-center justify-center mx-auto">
            <Sparkles className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-black text-ink m-0">
            {reviewedCount > 0
              ? 'আজকের ভুলের রিভিশন সম্পন্ন!'
              : 'আজ কোনো ভুলের revision due নেই'}
          </h1>
          {reviewedCount > 0 ? (
            <p className="text-sm text-muted m-0">
              আপনি {toBnDigits(reviewedCount)}টি প্রশ্নের মধ্যে {toBnDigits(correctCount)}টির সঠিক উত্তর দিয়েছেন। সঠিক উত্তরগুলোর পরবর্তী রিভিশন ১/৩/৭/১৪ দিনের ধাপে এগিয়ে গেছে।
            </p>
          ) : (
            <p className="text-sm text-muted m-0">
              আপনার আজকের নির্ধারিত সব ভুল রিভিশন হয়ে গেছে। নতুন অনুশীলনের জন্য আজকের ১০ বা মক টেস্ট দিতে পারেন।
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link
              href="/dashboard"
              className="rounded-xl bg-primary px-5 py-2.5 text-xs sm:text-sm font-black text-white no-underline hover:bg-primary-dark"
            >
              ড্যাশবোর্ডে ফিরুন
            </Link>
            <Link
              href="/mistakes"
              className="rounded-xl border border-line bg-cream px-5 py-2.5 text-xs sm:text-sm font-bold text-ink no-underline"
            >
              ভুলের খাতা দেখুন
            </Link>
            <Link
              href="/daily-10"
              className="rounded-xl border border-primary bg-white px-5 py-2.5 text-xs sm:text-sm font-bold text-primary no-underline"
            >
              আজকের ১০ খেলুন →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6 font-sans text-ink">
      {/* Header strip */}
      <div className="rounded-3xl border border-line bg-white p-5 sm:p-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black text-primary bg-primary-tint border border-teal-200 px-2.5 py-0.5 rounded-full">
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            ১ / ৩ / ৭ / ১৪ দিনের রিভিশন
          </span>
          <h1 className="text-xl sm:text-2xl font-black text-ink m-0 mt-1.5">
            আজ {toBnDigits(dueCount)}টা ভুলের revision due
          </h1>
        </div>
        <div className="text-right text-xs font-bold text-muted">
          প্রশ্ন {toBnDigits(idx + 1)} / {toBnDigits(items.length)}
        </div>
      </div>

      {/* Progress bar */}
      <div className="h-2 w-full rounded-full bg-white border border-line overflow-hidden">
        <div
          className="h-full bg-primary transition-all"
          style={{ width: `${Math.round(((idx + (feedback ? 1 : 0)) / items.length) * 100)}%` }}
        />
      </div>

      {/* Question Card */}
      {current && (
        <div className="rounded-3xl border border-line bg-white p-5 sm:p-7 space-y-5 shadow-xs">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
            {current.topicLabelBn && (
              <span className="rounded-full bg-cream border border-line px-2.5 py-0.5 text-ink">
                {current.topicLabelBn}
              </span>
            )}
            {current.variantUsed && (
              <span className="rounded-full bg-sky-50 border border-sky-200 px-2.5 py-0.5 text-sky-800">
                একই প্রশ্নের ভিন্ন রূপ
              </span>
            )}
            <span className="text-muted">
              পূর্বে ভুল: {toBnDigits(current.failureCount)} বার
            </span>
          </div>

          <h2 className="text-base sm:text-lg font-bold text-ink leading-relaxed m-0">
            {current.question}
          </h2>

          {current.options.length >= 2 ? (
            <div className="space-y-2.5">
              {current.options.map((opt, oi) => {
                const isSelected = selected === opt;
                const isRight = feedback && opt === feedback.correctAnswer;
                const isWrongChosen = feedback && isSelected && !feedback.isCorrect;

                return (
                  <button
                    key={`${opt}-${oi}`}
                    type="button"
                    disabled={Boolean(feedback) || submitting}
                    onClick={() => void submitAnswer({ selectedOption: opt })}
                    className={`w-full text-left rounded-2xl border px-4 py-3 text-sm font-medium transition flex items-start gap-3 cursor-pointer ${
                      isRight
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-950 font-bold'
                        : isWrongChosen
                          ? 'border-rose-400 bg-rose-50 text-rose-950 font-bold'
                          : isSelected
                            ? 'border-primary bg-primary-tint text-ink font-bold'
                            : 'border-line bg-white hover:bg-cream text-ink'
                    }`}
                  >
                    <span className="inline-flex w-6 h-6 shrink-0 items-center justify-center rounded-full text-xs font-black bg-cream border border-line text-muted">
                      {OPTION_LETTERS[oi] || toBnDigits(oi + 1)}
                    </span>
                    <span className="leading-relaxed">{opt}</span>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-line bg-cream p-4 space-y-3">
              <p className="text-xs text-muted m-0">
                এই আইটেমটির সঠিক উত্তর কি আপনার মনে আছে?
              </p>
              {!feedback && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void submitAnswer({ selfPassed: true })}
                    className="rounded-xl bg-primary px-4 py-2 text-xs font-black text-white border-none cursor-pointer"
                  >
                    হ্যাঁ, সঠিক মনে আছে
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => void submitAnswer({ selfPassed: false })}
                    className="rounded-xl border border-rose-300 bg-rose-50 px-4 py-2 text-xs font-bold text-rose-900 cursor-pointer"
                  >
                    ভুলে গেছি, আবার অনুশীলন করব
                  </button>
                </div>
              )}
            </div>
          )}

          {feedback && (
            <div
              className={`rounded-2xl border p-4 space-y-2 ${
                feedback.isCorrect
                  ? 'border-emerald-200 bg-emerald-50/70'
                  : 'border-rose-200 bg-rose-50/70'
              }`}
            >
              <div className="flex items-center gap-2 text-sm font-black">
                {feedback.isCorrect ? (
                  <span className="inline-flex items-center gap-1.5 text-emerald-800">
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    সঠিক উত্তর! পরের রিভিশন {toBnDigits(feedback.nextIntervalDays)} দিন পর।
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 text-rose-800">
                    <XCircle className="w-4 h-4" aria-hidden="true" />
                    ভুল হয়েছে — রিভিশন রিসেট হয়েছে (আগামীকাল আবার আসবে)।
                  </span>
                )}
              </div>
              <p className="text-xs font-bold text-ink m-0">
                সঠিক উত্তর: {feedback.correctAnswer}
              </p>
              {feedback.explanationBn && (
                <p className="text-xs text-muted m-0 leading-relaxed">{feedback.explanationBn}</p>
              )}
              <div className="pt-2 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleNext}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-5 py-2.5 text-xs font-black text-white border-none cursor-pointer"
                >
                  {idx + 1 >= items.length ? 'ফলাফল দেখুন' : 'পরবর্তী প্রশ্ন'}
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    askOwlAI({
                      prompt: `এই প্রশ্নে আমি বারবার ভুল করছি — এর পেছনের মূল নিয়ম, ট্র্যাপ এবং মনে রাখার কৌশল বুঝিয়ে দিন: "${current.question}"`,
                      context: {
                        surface: 'mistake_review',
                        topicLabelBn: current.topicLabelBn,
                        entity: {
                          type: 'mistake',
                          id: current.mistakeId,
                          title: current.question.slice(0, 120),
                          question: current.question,
                          options: current.options,
                          userSelected: selected || undefined,
                          correctAnswer: feedback.correctAnswer,
                          explanation: feedback.explanationBn,
                          isRevealed: true,
                        },
                      },
                    })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-white px-4 py-2.5 text-xs font-black text-emerald-800 hover:bg-emerald-50 cursor-pointer"
                >
                  Owl AI ট্র্যাপ ও কৌশল →
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
