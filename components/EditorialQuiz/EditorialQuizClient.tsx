'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { CheckCircle2, Clock, Lock, Newspaper, Unlock, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { toBnDigits } from '@/lib/bn-digits';
import { dhakaDateLabelFromStr } from '@/lib/date-dhaka';

interface QuizQuestion {
  id: string;
  question: string;
  options: string[];
  correctIndex?: number;
  explanation?: string;
  sourceStat?: string;
}

interface QuizData {
  date: string;
  title: string;
  sourceTitle: string;
  sourceName: string;
  sourceUrl: string;
  unlockAt: string;
  answersUnlocked: boolean;
  questions: QuizQuestion[];
}

const LETTERS = ['ক', 'খ', 'গ', 'ঘ'];

function formatCountdown(targetIso: string, nowMs: number): string {
  const diff = Math.max(0, Math.floor((Date.parse(targetIso) - nowMs) / 1000));
  const h = Math.floor(diff / 3600);
  const m = Math.floor((diff % 3600) / 60);
  const s = diff % 60;
  return toBnDigits(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
}

export default function EditorialQuizClient({
  initialData,
}: {
  initialData?: {
    serverNow: string;
    quiz: QuizData | null;
    dates: Array<{ date: string; title: string }>;
  };
}) {
  const searchParams = useSearchParams();
  const dateParam = searchParams.get('date') || '';

  const [loading, setLoading] = useState(!initialData);
  const [quiz, setQuiz] = useState<QuizData | null>(initialData?.quiz || null);
  const [dates, setDates] = useState<Array<{ date: string; title: string }>>(
    initialData?.dates || []
  );
  const [answers, setAnswers] = useState<number[]>([-1, -1, -1, -1, -1]);
  const [submittedAttempt, setSubmittedAttempt] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [serverOffsetMs, setServerOffsetMs] = useState(() =>
    initialData?.serverNow ? Date.parse(initialData.serverNow) - Date.now() : 0
  );
  const [nowMs, setNowMs] = useState(() =>
    initialData?.serverNow ? Date.parse(initialData.serverNow) : Date.now()
  );

  const loadQuiz = useCallback(async (targetDate?: string) => {
    if (!initialData || targetDate || dateParam) {
      setLoading(true);
    }
    try {
      const d = targetDate ?? dateParam;
      const url = d ? `/api/editorial-quiz?date=${encodeURIComponent(d)}` : '/api/editorial-quiz';
      const res = await fetch(url, { cache: 'no-store' });
      const data = await res.json();
      if (data?.serverNow) {
        const srv = Date.parse(data.serverNow);
        if (!Number.isNaN(srv)) {
          setServerOffsetMs(srv - Date.now());
          setNowMs(srv);
        }
      }
      setQuiz(data?.quiz || null);
      setDates(data?.dates || []);
      if (data?.attempt) {
        setSubmittedAttempt(data.attempt);
        setAnswers(data.attempt.answers || [-1, -1, -1, -1, -1]);
      } else {
        setSubmittedAttempt(null);
        setAnswers([-1, -1, -1, -1, -1]);
      }
    } catch {
      toast.error('সম্পাদকীয় কুইজ লোড করা যায়নি');
    } finally {
      setLoading(false);
    }
  }, [dateParam]);

  useEffect(() => {
    void loadQuiz();
  }, [loadQuiz]);

  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now() + serverOffsetMs);
    }, 1000);
    return () => clearInterval(id);
  }, [serverOffsetMs]);

  const handleSubmit = async () => {
    if (!quiz || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch('/api/editorial-quiz', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: quiz.date,
          answers,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data?.error || 'জমা দেওয়া যায়নি');
        return;
      }
      setSubmittedAttempt(data.attempt);
      toast.success(data.message || 'উত্তর জমা হয়েছে!');
      if (data.answersUnlocked) {
        await loadQuiz(quiz.date);
      }
    } catch {
      toast.error('জমা দিতে সমস্যা হয়েছে');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-8">
        <div className="rounded-3xl border border-line bg-white p-6 min-h-[300px] animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-6 font-sans text-ink">
      <header className="rounded-3xl border border-line bg-white p-5 sm:p-8 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-tint border border-teal-200 px-3 py-1 text-xs font-black text-primary">
            <Newspaper className="w-3.5 h-3.5" aria-hidden="true" />
            সম্পাদকীয় সংখ্যা কুইজ · ৫ প্রশ্ন
          </span>
          {quiz && (
            <span className="text-xs font-bold text-muted">
              {dhakaDateLabelFromStr(quiz.date, { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-ink m-0">
          {quiz ? quiz.title : 'সম্পাদকীয় সংখ্যা কুইজ'}
        </h1>

        {quiz?.sourceTitle && (
          <p className="text-xs text-muted m-0">
            তথ্যসূত্র: <strong className="text-ink">{quiz.sourceTitle}</strong>
            {quiz.sourceName ? ` (${quiz.sourceName})` : ''}
            {quiz.sourceUrl && (
              <>
                {' · '}
                <a
                  href={quiz.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary font-bold underline"
                >
                  মূল নিবন্ধ ↗
                </a>
              </>
            )}
          </p>
        )}

        {dates.length > 1 && (
          <div className="flex flex-wrap gap-1.5 pt-1">
            {dates.map((d) => (
              <Link
                key={d.date}
                href={`/editorial-quiz?date=${encodeURIComponent(d.date)}`}
                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold no-underline ${
                  quiz?.date === d.date
                    ? 'bg-primary text-white border-primary'
                    : 'bg-cream text-ink border-line hover:border-primary'
                }`}
              >
                {dhakaDateLabelFromStr(d.date, { day: 'numeric', month: 'short' })}
              </Link>
            ))}
          </div>
        )}
      </header>

      {!quiz ? (
        <div className="rounded-3xl border border-line bg-white p-8 text-center space-y-3">
          <p className="text-sm font-bold text-ink m-0">
            আজকের সম্পাদকীয় সংখ্যা কুইজ এখনো প্রকাশিত হয়নি।
          </p>
          <p className="text-xs text-muted m-0">
            ততক্ষণে আজকের সংবাদ ও ১০টি দৈনিক প্রশ্ন অনুশীলন করতে পারেন।
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <Link
              href="/news-archive"
              className="rounded-xl bg-primary px-4 py-2 text-xs font-black text-white no-underline"
            >
              নিউজ আর্কাইভ →
            </Link>
            <Link
              href="/daily-10"
              className="rounded-xl border border-line bg-cream px-4 py-2 text-xs font-bold text-ink no-underline"
            >
              আজকের ১০
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Unlock status banner */}
          <div
            className={`rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3 text-xs ${
              quiz.answersUnlocked
                ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                : 'border-amber-200 bg-amber-50 text-amber-950'
            }`}
          >
            {quiz.answersUnlocked ? (
              <span className="inline-flex items-center gap-2 font-bold">
                <Unlock className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                উত্তর ও ব্যাখ্যা আনলক হয়েছে!
                {submittedAttempt && typeof submittedAttempt.score === 'number'
                  ? ` আপনার স্কোর: ${toBnDigits(submittedAttempt.score)} / ${toBnDigits(submittedAttempt.total || 5)}`
                  : ''}
              </span>
            ) : (
              <>
                <span className="inline-flex items-center gap-2 font-bold">
                  <Lock className="w-4 h-4 text-amber-800" aria-hidden="true" />
                  সঠিক উত্তর আগামীকাল সকাল ৬:০০টায় আনলক হবে। এখনই আপনার উত্তর জমা দিন।
                </span>
                <span className="inline-flex items-center gap-1 font-black tabular-nums">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  বাকি: {formatCountdown(quiz.unlockAt, nowMs)}
                </span>
              </>
            )}
          </div>

          {/* 5 Questions */}
          {quiz.questions.map((q, qIdx) => {
            const selectedIdx = answers[qIdx] ?? -1;
            const unlocked = quiz.answersUnlocked && typeof q.correctIndex === 'number';
            const isCorrect = unlocked && selectedIdx === q.correctIndex;

            return (
              <article
                key={q.id}
                className="rounded-2xl border border-line bg-white p-5 space-y-3 shadow-2xs"
              >
                <div className="flex items-center justify-between gap-2 text-xs font-bold">
                  <span className="text-primary">প্রশ্ন {toBnDigits(qIdx + 1)} / {toBnDigits(5)}</span>
                  {unlocked && submittedAttempt ? (
                    isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" /> সঠিক
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-rose-700">
                        <XCircle className="w-4 h-4" aria-hidden="true" /> ভুল
                      </span>
                    )
                  ) : null}
                </div>

                <h2 className="text-base font-bold text-ink m-0 leading-relaxed">{q.question}</h2>

                <div className="grid sm:grid-cols-2 gap-2">
                  {q.options.map((opt, oIdx) => {
                    const chosen = selectedIdx === oIdx;
                    const rightOpt = unlocked && q.correctIndex === oIdx;
                    const wrongOpt = unlocked && chosen && q.correctIndex !== oIdx;
                    return (
                      <button
                        key={oIdx}
                        type="button"
                        disabled={unlocked}
                        onClick={() =>
                          setAnswers((prev) => {
                            const next = [...prev];
                            next[qIdx] = oIdx;
                            return next;
                          })
                        }
                        className={`text-left rounded-xl border px-3.5 py-2.5 text-xs sm:text-sm font-medium transition cursor-pointer ${
                          rightOpt
                            ? 'border-emerald-400 bg-emerald-50 text-emerald-950 font-bold'
                            : wrongOpt
                              ? 'border-rose-400 bg-rose-50 text-rose-950 font-bold'
                              : chosen
                                ? 'border-primary bg-primary-tint text-ink font-bold'
                                : 'border-line bg-cream/40 hover:bg-cream text-ink'
                        }`}
                      >
                        {LETTERS[oIdx] || toBnDigits(oIdx + 1)}. {opt}
                      </button>
                    );
                  })}
                </div>

                {unlocked && q.explanation && (
                  <p className="text-xs text-muted bg-cream border border-line rounded-xl p-3 m-0 leading-relaxed">
                    <strong className="text-ink">ব্যাখ্যা:</strong> {q.explanation}
                    {q.sourceStat ? ` (${q.sourceStat})` : ''}
                  </p>
                )}
              </article>
            );
          })}

          {!quiz.answersUnlocked && (
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleSubmit()}
                className="rounded-xl bg-primary px-6 py-3 text-sm font-black text-white border-none hover:bg-primary-dark cursor-pointer"
              >
                {submitting
                  ? 'সংরক্ষণ হচ্ছে...'
                  : submittedAttempt
                    ? 'উত্তর আপডেট করুন'
                    : '৫টি উত্তর জমা দিন'}
              </button>
              {submittedAttempt && (
                <span className="text-xs font-bold text-emerald-800">
                  ✓ আপনার উত্তর সংরক্ষিত আছে — আগামীকাল সকালে উত্তর আনলক হবে।
                </span>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
