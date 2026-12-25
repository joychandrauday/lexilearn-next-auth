'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { CheckCircle2, Clock, FileText, History, Lock, Play, Send } from 'lucide-react';
import { toast } from 'sonner';
import { toBnDigits } from '@/lib/bn-digits';
import { dhakaDateLabelFromStr } from '@/lib/date-dhaka';

interface RubricItem {
  id: string;
  labelBn: string;
  maxScore: number;
}

interface WeeklyPrompt {
  id: string;
  weekKey: string;
  title: string;
  promptBn: string;
  examTrack: string;
  durationMinutes: number;
  wordTarget: number;
  rubricItems: RubricItem[];
  modelAnswer: string | null;
}

interface HistoryRow {
  weekKey: string;
  promptTitle: string;
  wordCount: number;
  timeSpentSeconds: number;
  selfTotalScore: number;
  submittedAt: string;
}

function fmtClock(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return toBnDigits(`${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`);
}

export default function WeeklyWrittenClient({
  initialData,
}: {
  initialData?: { prompt: WeeklyPrompt | null };
}) {
  const { status } = useSession();
  const [loading, setLoading] = useState(!initialData);
  const [guest, setGuest] = useState(false);
  const [prompt, setPrompt] = useState<WeeklyPrompt | null>(initialData?.prompt || null);
  const [history, setHistory] = useState<HistoryRow[]>([]);

  const [started, setStarted] = useState(false);
  const [responseText, setResponseText] = useState('');
  const [elapsedSec, setElapsedSec] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const [unlockedAnswer, setUnlockedAnswer] = useState<string | null>(null);
  const [rubricChecked, setRubricChecked] = useState<Record<string, boolean>>({});
  const [savingRubric, setSavingRubric] = useState(false);
  const expiredRef = useRef(false);

  const loadWeekly = useCallback(async () => {
    if (!initialData) setLoading(true);
    try {
      const res = await fetch('/api/focus-writing/weekly', { cache: 'no-store' });
      const data = await res.json();
      if (data?.success) {
        setGuest(Boolean(data.guest));
        setPrompt(data.prompt || null);
        setHistory(data.history || []);
        if (data.submission) {
          setResponseText(data.submission.responseText || '');
          setElapsedSec(data.submission.timeSpentSeconds || 0);
          setUnlockedAnswer(data.prompt?.modelAnswer || null);
          const map: Record<string, boolean> = {};
          for (const sc of data.submission.selfCheck || []) {
            map[sc.rubricId] = Boolean(sc.checked);
          }
          setRubricChecked(map);
        }
      }
    } catch {
      toast.error('সাপ্তাহিক রিটেন টপিক লোড করা যায়নি');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status === 'loading') return;
    void loadWeekly();
  }, [status, loadWeekly]);

  const totalSeconds = (prompt?.durationMinutes || 30) * 60;
  const remainingSeconds = Math.max(0, totalSeconds - elapsedSec);

  const submitWritten = useCallback(
    async (timeExpired = false) => {
      if (!prompt || submitting) return;
      setSubmitting(true);
      try {
        const res = await fetch('/api/focus-writing/weekly', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            weekKey: prompt.weekKey,
            responseText,
            timeSpentSeconds: elapsedSec,
            timeExpired,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          toast.error(data?.error || 'জমা দেওয়া যায়নি');
          return;
        }
        setStarted(false);
        setUnlockedAnswer(data.modelAnswer || null);
        if (Array.isArray(data.history)) setHistory(data.history);
        toast.success(
          timeExpired
            ? 'সময় শেষ — মডেল উত্তর ও সেলফ-চেক রুব্রিক আনলক হয়েছে!'
            : 'জমা হয়েছে! নিচে মডেল উত্তর ও রুব্রিক দেখুন।'
        );
      } catch {
        toast.error('জমা দিতে সমস্যা হয়েছে');
      } finally {
        setSubmitting(false);
      }
    },
    [prompt, submitting, responseText, elapsedSec]
  );

  useEffect(() => {
    if (!started || unlockedAnswer !== null) return;
    const id = setInterval(() => {
      setElapsedSec((prev) => {
        const next = prev + 1;
        if (next >= totalSeconds && !expiredRef.current) {
          expiredRef.current = true;
          void submitWritten(true);
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [started, unlockedAnswer, totalSeconds, submitWritten]);

  const wordCount = useMemo(
    () => responseText.trim().split(/\s+/).filter(Boolean).length,
    [responseText]
  );

  const selfScore = useMemo(() => {
    if (!prompt?.rubricItems) return { score: 0, max: 0 };
    let score = 0;
    let max = 0;
    for (const r of prompt.rubricItems) {
      max += r.maxScore;
      if (rubricChecked[r.id]) score += r.maxScore;
    }
    return { score, max };
  }, [prompt?.rubricItems, rubricChecked]);

  const toggleRubric = async (item: RubricItem) => {
    if (!prompt) return;
    const nextMap = { ...rubricChecked, [item.id]: !rubricChecked[item.id] };
    setRubricChecked(nextMap);

    if (guest) return;
    setSavingRubric(true);
    try {
      const payload = (prompt.rubricItems || []).map((r) => ({
        rubricId: r.id,
        checked: Boolean(nextMap[r.id]),
        score: nextMap[r.id] ? r.maxScore : 0,
      }));
      const res = await fetch('/api/focus-writing/weekly', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ weekKey: prompt.weekKey, selfCheck: payload }),
      });
      const data = await res.json();
      if (data?.success && Array.isArray(data.history)) {
        setHistory(data.history);
      }
    } catch {
      /* non-blocking */
    } finally {
      setSavingRubric(false);
    }
  };

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="rounded-3xl border border-line bg-white p-6 min-h-[280px] animate-pulse" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6 font-sans text-ink">
      <header className="rounded-3xl border border-line bg-white p-5 sm:p-8 space-y-3 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-tint border border-teal-200 px-3 py-1 text-xs font-black text-primary">
            <FileText className="w-3.5 h-3.5" aria-hidden="true" />
            সাপ্তাহিক লিখিত অনুশীলন · ফোকাস রাইটিং
          </span>
          {prompt && (
            <span className="text-xs font-bold text-muted">
              সপ্তাহ: {dhakaDateLabelFromStr(prompt.weekKey, { day: 'numeric', month: 'long', year: 'numeric' })}
            </span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-black text-ink m-0">
          {prompt ? prompt.title : 'সাপ্তাহিক ফোকাস রাইটিং অনুশীলন'}
        </h1>

        {prompt && (
          <>
            <p className="text-sm text-muted leading-relaxed m-0">{prompt.promptBn}</p>
            <div className="flex flex-wrap gap-2 text-xs font-bold text-muted pt-1">
              <span className="rounded-lg bg-cream border border-line px-2.5 py-1">
                ⏱ সময়: {toBnDigits(prompt.durationMinutes)} মিনিট
              </span>
              <span className="rounded-lg bg-cream border border-line px-2.5 py-1">
                📝 লক্ষ্যমাত্রা: ~{toBnDigits(prompt.wordTarget)} শব্দ
              </span>
            </div>
          </>
        )}
      </header>

      {!prompt ? (
        <div className="rounded-3xl border border-line bg-white p-8 text-center space-y-3">
          <p className="text-sm font-bold text-ink m-0">এই সপ্তাহের লিখিত টপিক এখনো নির্ধারিত হয়নি।</p>
          <Link
            href="/focus-writing"
            className="inline-block rounded-xl bg-primary px-5 py-2.5 text-xs font-black text-white no-underline"
          >
            সব ফোকাস রাইটিং টপিক দেখুন →
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Writing box + timer */}
          <section className="rounded-3xl border border-line bg-white p-5 sm:p-7 space-y-4 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
                <span className="text-xs font-bold text-muted">বাকি সময়:</span>
                <span className="text-lg font-black text-primary tabular-nums">
                  {fmtClock(remainingSeconds)}
                </span>
              </div>
              <div className="text-xs font-bold text-muted">
                শব্দসংখ্যা: <strong className="text-ink">{toBnDigits(wordCount)}</strong> / {toBnDigits(prompt.wordTarget)}
              </div>
            </div>

            {!started && unlockedAnswer === null ? (
              <div className="rounded-2xl border border-line bg-cream p-5 text-center space-y-3">
                <p className="text-xs sm:text-sm text-ink font-semibold m-0">
                  টাইমার চালু করে লিখুন — উত্তর জমা দিলে বা সময় শেষ হলে মডেল উত্তর ও সেলফ-চেক রুব্রিক আনলক হবে।
                </p>
                <button
                  type="button"
                  onClick={() => setStarted(true)}
                  className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-black text-white border-none hover:bg-primary-dark cursor-pointer"
                >
                  <Play className="w-4 h-4" aria-hidden="true" />
                  লেখা শুরু করুন
                </button>
              </div>
            ) : (
              <>
                <textarea
                  value={responseText}
                  onChange={(e) => setResponseText(e.target.value)}
                  disabled={unlockedAnswer !== null}
                  rows={10}
                  placeholder="এখানে আপনার উত্তর লিখুন..."
                  className="w-full rounded-2xl border border-line bg-cream/40 p-4 text-sm text-ink leading-relaxed focus:outline-none focus:border-primary"
                />

                {unlockedAnswer === null && (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-muted inline-flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      জমা দেওয়ার পর বা সময় শেষ হলে মডেল উত্তর খুলবে
                    </span>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void submitWritten(false)}
                      className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-2.5 text-sm font-black text-white border-none hover:bg-primary-dark cursor-pointer"
                    >
                      <Send className="w-4 h-4" aria-hidden="true" />
                      {submitting ? 'জমা হচ্ছে...' : 'উত্তর জমা দিন'}
                    </button>
                  </div>
                )}
              </>
            )}
          </section>

          {/* Model answer + Self-check rubric (unlocked after submit or timer) */}
          {unlockedAnswer !== null && (
            <div className="space-y-6">
              <section className="rounded-3xl border border-emerald-200 bg-white p-5 sm:p-7 space-y-3 shadow-xs">
                <h2 className="text-lg font-black text-emerald-900 m-0 flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 text-emerald-700" aria-hidden="true" />
                  মডেল উত্তর
                </h2>
                <div className="rounded-2xl border border-line bg-cream/60 p-4 text-sm text-ink leading-relaxed whitespace-pre-line">
                  {unlockedAnswer}
                </div>
              </section>

              <section className="rounded-3xl border border-line bg-white p-5 sm:p-7 space-y-4 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-black text-ink m-0">সেলফ-চেক রুব্রিক</h2>
                    <p className="text-xs text-muted m-0 mt-0.5">
                      মডেল উত্তরের সাথে মিলিয়ে নিজের লেখাটি যাচাই করুন।
                    </p>
                  </div>
                  <div className="rounded-xl bg-primary-tint border border-teal-200 px-3 py-1.5 text-xs font-black text-primary">
                    মোট স্কোর: {toBnDigits(selfScore.score)} / {toBnDigits(selfScore.max)}
                    {savingRubric ? ' (সেভ হচ্ছে...)' : ''}
                  </div>
                </div>

                <ul className="list-none p-0 m-0 space-y-2">
                  {(prompt.rubricItems || []).map((item) => {
                    const checked = Boolean(rubricChecked[item.id]);
                    return (
                      <li key={item.id}>
                        <label className="flex items-center justify-between gap-3 rounded-xl border border-line bg-cream/40 px-4 py-3 cursor-pointer hover:border-primary">
                          <span className="flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-ink">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => void toggleRubric(item)}
                              className="accent-primary w-4 h-4"
                            />
                            {item.labelBn}
                          </span>
                          <span className="text-xs font-black text-primary shrink-0">
                            {toBnDigits(item.maxScore)} নম্বর
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>

                {guest && (
                  <p className="text-xs text-muted m-0">
                    আপনার লেখা ও সেলফ-চেক স্কোরের ইতিহাস সংরক্ষণ করতে{' '}
                    <Link href="/login?callbackUrl=/focus-writing/weekly" className="font-bold text-primary underline">
                      লগইন করুন
                    </Link>
                    ।
                  </p>
                )}
              </section>
            </div>
          )}
        </div>
      )}

      {/* History for logged-in */}
      {!guest && history.length > 0 && (
        <section className="rounded-3xl border border-line bg-white p-5 sm:p-7 space-y-3 shadow-xs">
          <h2 className="text-base sm:text-lg font-black text-ink m-0 flex items-center gap-2">
            <History className="w-5 h-5 text-primary" aria-hidden="true" />
            আপনার সাপ্তাহিক লিখিত অনুশীলনের ইতিহাস
          </h2>
          <div className="space-y-2">
            {history.map((h) => (
              <div
                key={h.weekKey}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-cream/50 px-4 py-2.5 text-xs"
              >
                <div>
                  <span className="font-black text-ink">{h.promptTitle}</span>
                  <span className="text-muted block text-[11px]">
                    {dhakaDateLabelFromStr(h.weekKey, { day: 'numeric', month: 'long', year: 'numeric' })} ·{' '}
                    {toBnDigits(h.wordCount)} শব্দ · {fmtClock(h.timeSpentSeconds)}
                  </span>
                </div>
                <span className="font-black text-primary">
                  রুব্রিক স্কোর: {toBnDigits(h.selfTotalScore)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
