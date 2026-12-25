'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { useSession } from 'next-auth/react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Flame,
  Trophy,
  XCircle,
} from 'lucide-react';
import { dhakaDateLabelFromStr, todayDhaka } from '../../lib/date-dhaka';
import { toBnDigits } from '../../lib/bn-digits';
import { trackGa4Event } from '../../lib/analytics/ga4';
import type { CheckFeedback } from './Daily10Explanation';

const Daily10Explanation = dynamic(() => import('./Daily10Explanation'), { ssr: false });
const Daily10ResultView = dynamic(() => import('./Daily10ResultView'), { ssr: false });

const LOCAL_KEY = (date: string) => `owl-daily10-${date}`;
const PROGRESS_KEY = (date: string) => `owl-daily10-progress-${date}`;
const OPTION_LETTERS = ['ক', 'খ', 'গ', 'ঘ', 'ঙ', 'চ'];

export interface Daily10InitialData {
  date: string;
  theme: string;
  questions: any[];
}

function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return toBnDigits(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
}

async function notify(type: 'success' | 'error', msg: string) {
  try {
    const { toast } = await import('sonner');
    toast[type](msg);
  } catch {
    /* ignore */
  }
}

export default function Daily10Client({
  initialData,
}: {
  initialData?: Daily10InitialData;
}) {
  const { data: session, status: sessionStatus } = useSession();
  const hasInitial = Boolean(initialData?.questions && initialData.questions.length > 0);
  const [loading, setLoading] = useState(!hasInitial);
  const [data, setData] = useState<any>(hasInitial ? initialData : null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [checkResults, setCheckResults] = useState<Record<string, CheckFeedback>>({});
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [stalled, setStalled] = useState(false);
  const [resumedBanner, setResumedBanner] = useState(false);
  const [reminderSaved, setReminderSaved] = useState(false);
  const [challengeToken, setChallengeToken] = useState('');
  const [incomingChallenge, setIncomingChallenge] = useState<any>(null);
  const [challengeComparison, setChallengeComparison] = useState<any>(null);
  const mergedRef = useRef(false);
  const hydratedServerStateRef = useRef(false);

  const restoreLocalProgress = useCallback((challengeData: any) => {
    if (!challengeData?.questions?.length || !challengeData?.date) return;
    let restoredAnswers: Record<string, number> | null = null;
    let restoredCurrent = 0;
    let restoredElapsed = 0;
    let restoredChecks: Record<string, CheckFeedback> = {};

    try {
      const raw = localStorage.getItem(PROGRESS_KEY(challengeData.date));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && !parsed.completed && parsed.answers && typeof parsed.answers === 'object') {
          restoredAnswers = parsed.answers;
          restoredCurrent = Number(parsed.current) || 0;
          restoredElapsed = Number(parsed.timeSeconds) || 0;
          if (parsed.checkResults && typeof parsed.checkResults === 'object') {
            restoredChecks = parsed.checkResults;
          }
        }
      }
    } catch {
      /* ignore */
    }

    const dbDraft = challengeData.draftProgress;
    if (dbDraft && dbDraft.answers && typeof dbDraft.answers === 'object') {
      const dbCount = Object.keys(dbDraft.answers).length;
      const localCount = restoredAnswers ? Object.keys(restoredAnswers).length : 0;
      if (dbCount >= localCount && dbCount > 0) {
        restoredAnswers = dbDraft.answers;
        restoredCurrent = Number(dbDraft.current) || 0;
        restoredElapsed = Number(dbDraft.timeSeconds) || 0;
      }
    }

    if (restoredAnswers && Object.keys(restoredAnswers).length > 0) {
      setAnswers(restoredAnswers);
      setCurrent(Math.min(challengeData.questions.length - 1, Math.max(0, restoredCurrent)));
      setElapsed(restoredElapsed);
      if (Object.keys(restoredChecks).length > 0) {
        setCheckResults(restoredChecks);
      }
      setResumedBanner(true);
    }

    const startKey = `owl_d10_start_${challengeData.date}`;
    let started = false;
    try {
      started = Boolean(sessionStorage.getItem(startKey));
      sessionStorage.setItem(startKey, '1');
    } catch {
      /* ignore */
    }
    if (!started) {
      trackGa4Event('daily10_start', {
        date: challengeData.date,
        total: challengeData.questions.length,
      });
    }
  }, []);

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true);
      try {
        let urlToken = '';
        if (typeof window !== 'undefined') {
          urlToken = new URLSearchParams(window.location.search).get('challenge') || '';
        }
        let targetDate = '';
        let loadedChallenge: any = null;
        if (urlToken) {
          setChallengeToken(urlToken);
          const chRes = await fetch(
            `/api/daily-10/challenge?token=${encodeURIComponent(urlToken)}`
          ).catch(() => null);
          const chJson = chRes?.ok ? await chRes.json().catch(() => null) : null;
          if (chJson?.success && chJson.challenge) {
            loadedChallenge = chJson.challenge;
            setIncomingChallenge(loadedChallenge);
            targetDate = loadedChallenge.date || '';
          }
        }

        const res = await fetch(
          targetDate ? `/api/daily-10?date=${encodeURIComponent(targetDate)}` : '/api/daily-10'
        );
        if (!res.ok) throw new Error('Failed');
        const payload = await res.json();
        setData(payload);
        setReminderSaved(Boolean(payload.reminderEnabled));
        if (payload.hasAttempt) {
          setResult({
            ...payload.attempt,
            review: payload.review,
            streak: payload.streak,
            alreadyAttempted: true,
            saved: true,
          });
          setDisplayName(payload.attempt?.displayName || '');
          if (urlToken && loadedChallenge) {
            fetch('/api/daily-10/challenge', {
              method: 'PATCH',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ token: urlToken }),
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((cJson) => {
                if (cJson?.success && cJson.comparison) {
                  setChallengeComparison(cJson.comparison);
                }
              })
              .catch(() => {});
          }
          try {
            localStorage.removeItem(PROGRESS_KEY(payload.date));
          } catch {
            /* ignore */
          }
        } else {
          restoreLocalProgress(payload);
        }
      } catch {
        if (!silent) {
          void notify('error', 'আজকের সেট লোড করা যায়নি');
        }
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [restoreLocalProgress]
  );

  // First-paint path: when SSR initialData exists, hydrate localStorage immediately
  // without a blocking network waterfall. Only call /api/daily-10 when needed
  // (midnight date rollover, incoming ?challenge= token, or authenticated user state).
  useEffect(() => {
    if (!hasInitial || !initialData) {
      void load(false);
      return;
    }

    restoreLocalProgress(initialData);

    const urlToken =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('challenge') || ''
        : '';
    const dateRolledOver = initialData.date !== todayDhaka();
    const needsServerSync =
      Boolean(urlToken) || dateRolledOver || sessionStatus === 'authenticated';

    if (needsServerSync && !hydratedServerStateRef.current) {
      hydratedServerStateRef.current = true;
      void load(true);
    }
  }, [hasInitial, initialData, sessionStatus, load, restoreLocalProgress]);

  // If loading stalls (only when SSR initialData was missing), offer a retry.
  useEffect(() => {
    if (!loading) {
      setStalled(false);
      return;
    }
    const t = setTimeout(() => setStalled(true), 8000);
    return () => clearTimeout(t);
  }, [loading]);

  // Timer: counts up, never auto-submits (overtime is allowed).
  useEffect(() => {
    if (loading || result || !data) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [loading, result, data]);

  // Guest attempt saved in localStorage -> merge into the account on login.
  useEffect(() => {
    if (!session?.user || !data || data.hasAttempt || result || mergedRef.current) return;
    let raw: string | null = null;
    try {
      raw = localStorage.getItem(LOCAL_KEY(data.date));
    } catch {
      return;
    }
    if (!raw) return;
    mergedRef.current = true;
    try {
      const local = JSON.parse(raw);
      fetch('/api/daily-10/attempt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: data.date,
          answers: local.answers || [],
          timeSeconds: local.timeSeconds || 0,
        }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((resJson) => {
          if (resJson?.success) {
            setResult(resJson);
            localStorage.removeItem(LOCAL_KEY(data.date));
            void notify('success', 'গেস্ট হিসেবে দেওয়া উত্তর তোমার অ্যাকাউন্টে সেভ হয়েছে');
          }
        })
        .catch(() => {
          mergedRef.current = false;
        });
    } catch {
      mergedRef.current = false;
    }
  }, [session, data, result]);

  const questions: any[] = data?.questions || [];
  const total = questions.length;
  const answeredCount = Object.keys(answers).length;
  const question = questions[current];

  const persistProgress = useCallback(
    (
      nextAnswers: Record<string, number>,
      nextCurrent: number,
      nextChecks?: Record<string, CheckFeedback>
    ) => {
      if (!data?.date) return;
      const count = Object.keys(nextAnswers).length;
      try {
        localStorage.setItem(
          PROGRESS_KEY(data.date),
          JSON.stringify({
            date: data.date,
            answers: nextAnswers,
            current: nextCurrent,
            timeSeconds: elapsed,
            checkResults: nextChecks ?? checkResults,
            answeredCount: count,
            total,
            completed: false,
          })
        );
      } catch {
        /* ignore */
      }
      if (session?.user) {
        void fetch('/api/daily-10/attempt', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'save_progress',
            date: data.date,
            answers: nextAnswers,
            current: nextCurrent,
            timeSeconds: elapsed,
          }),
        }).catch(() => {});
      }
    },
    [data?.date, elapsed, checkResults, total, session?.user]
  );

  // Abandon guard when user has started answering
  useEffect(() => {
    if (answeredCount === 0 || result) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [answeredCount, result]);

  const handleSelectOption = async (sourceId: string, optionIdx: number) => {
    if (answers[sourceId] !== undefined || !data?.date) return;
    const nextAnswers = { ...answers, [sourceId]: optionIdx };
    setAnswers(nextAnswers);
    persistProgress(nextAnswers, current);

    setCheckingId(sourceId);
    try {
      const res = await fetch('/api/daily-10/check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: data.date,
          sourceId,
          selectedIndex: optionIdx,
        }),
      });
      const json = res.ok ? await res.json() : null;
      if (json?.success) {
        const fb: CheckFeedback = {
          isCorrect: Boolean(json.isCorrect),
          correctIndex: Number(json.correctIndex),
          correctAnswer: String(json.correctAnswer || ''),
          explanation: String(json.explanation || ''),
        };
        const nextChecks = { ...checkResults, [sourceId]: fb };
        setCheckResults(nextChecks);
        persistProgress(nextAnswers, current, nextChecks);
      }
    } catch {
      /* instant check is non-blocking */
    } finally {
      setCheckingId(null);
    }
  };

  const goToQuestion = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(total - 1, nextIdx));
    setCurrent(clamped);
    if (Object.keys(answers).length > 0) {
      persistProgress(answers, clamped);
    }
  };

  const submit = async () => {
    if (submitting) return;
    setSubmitting(true);
    try {
      const payload = {
        date: data.date,
        answers: Object.entries(answers).map(([sourceId, selectedIndex]) => ({
          sourceId,
          selectedIndex,
        })),
        timeSeconds: elapsed,
      };
      const res = await fetch('/api/daily-10/attempt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error('Submit failed');
      const resData = await res.json();
      setResult(resData);
      try {
        localStorage.removeItem(PROGRESS_KEY(data.date));
      } catch {
        /* ignore */
      }
      const doneKey = `owl_d10_done_${data.date}`;
      let alreadyTrackedDone = false;
      try {
        alreadyTrackedDone = Boolean(sessionStorage.getItem(doneKey));
        sessionStorage.setItem(doneKey, '1');
      } catch {
        /* ignore */
      }
      if (!alreadyTrackedDone) {
        const { getStoredDesiredExamId } = await import('../../lib/config/exams');
        const desiredExam = getStoredDesiredExamId();
        trackGa4Event('daily10_complete', {
          date: data.date,
          score: resData?.score ?? 0,
          total: resData?.total ?? total,
          ...(desiredExam ? { exam: desiredExam } : {}),
          time_seconds: elapsed,
        });
        if (
          resData?.saved &&
          !resData?.alreadyAttempted &&
          typeof resData?.streak === 'number' &&
          resData.streak > 0
        ) {
          trackGa4Event('streak_extend', {
            streak: resData.streak,
            source: 'daily10',
          });
        }
      }
      if (!resData.saved) {
        try {
          localStorage.setItem(
            LOCAL_KEY(data.date),
            JSON.stringify({ answers: payload.answers, timeSeconds: elapsed })
          );
        } catch {
          /* ignore */
        }
      }
      if (challengeToken && incomingChallenge) {
        try {
          const chPatch = await fetch('/api/daily-10/challenge', {
            method: 'PATCH',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              token: challengeToken,
              score: resData?.score ?? 0,
              total: resData?.total ?? total,
              timeSeconds: elapsed,
              name: displayName.trim() || session?.user?.name || 'আপনি',
            }),
          });
          const chJson = chPatch.ok ? await chPatch.json() : null;
          if (chJson?.success && chJson.comparison) {
            setChallengeComparison(chJson.comparison);
            trackGa4Event('challenge_accept', {
              token: challengeToken,
              date: data.date,
              score: resData?.score ?? 0,
            });
          }
        } catch {
          /* challenge comparison non-blocking */
        }
      }
    } catch {
      void notify('error', 'সাবমিট করা যায়নি, আবার চেষ্টা করো');
    } finally {
      setSubmitting(false);
    }
  };

  // ---------------------------------------------------------------- loading fallback (only if SSR failed)
  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF8F3] pb-20">
        <section className="bg-[#FFF9EE] border-b border-[#C5A880]/50 text-[#1A2E2A] pt-8 pb-14 px-4">
          <div className="max-w-2xl mx-auto space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-[#0B5A54] m-0">{dhakaDateLabelFromStr(todayDhaka())}</p>
                <h1 className="text-2xl sm:text-3xl font-black text-[#1A2E2A] m-0">আজকের ১০</h1>
                <p className="text-[#1A2E2A]/75 text-xs m-0">
                  সবার জন্য একই ১০টা প্রশ্ন · প্রস্তুতি লোড হচ্ছে…
                </p>
              </div>
              <div className="text-right" aria-hidden="true">
                <span className="text-2xl font-black text-[#0B5A54] flex items-center gap-1.5">
                  <Clock className="w-4 h-4" /> ০০:০০
                </span>
                <span className="text-[10px] text-[#1A2E2A]/70 block">
                  স্টপওয়াচ — সময়সীমা নেই, শেষ হলেও টেস্ট থামে না
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2" aria-hidden="true">
              <div className="flex-1 h-2 bg-[#C5A880]/30 rounded-full overflow-hidden" />
              <span className="text-[10px] font-black text-[#0B5A54]">০/১০</span>
            </div>
          </div>
        </section>

        <div className="max-w-2xl mx-auto px-4 -mt-8">
          <div className="bg-white rounded-2xl border border-gray-200 p-8 shadow-sm flex flex-col items-center justify-center gap-3">
            <div className="w-8 h-8 rounded-full border-3 border-[#0B5A54] border-t-transparent animate-spin" />
            <p className="text-xs font-bold text-gray-600 m-0">আজকের ১০ তৈরি হচ্ছে...</p>
            {stalled ? (
              <>
                <p className="text-xs text-gray-500 m-0">লোড হতে সময় লাগছে…</p>
                <button
                  type="button"
                  onClick={() => {
                    setStalled(false);
                    void load(false);
                  }}
                  className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-800 cursor-pointer"
                >
                  আবার চেষ্টা করো
                </button>
              </>
            ) : null}
          </div>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-sm font-black text-gray-800 m-0">আজকের সেট এখন পাওয়া যাচ্ছে না</p>
        <p className="text-xs text-gray-500 mt-1 mb-4">একটু পরে আবার চেষ্টা করো।</p>
        <button
          type="button"
          onClick={() => void load(false)}
          className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-800 cursor-pointer"
        >
          আবার চেষ্টা
        </button>
      </div>
    );
  }

  if (result) {
    return (
      <Daily10ResultView
        data={data}
        result={result}
        elapsed={elapsed}
        sessionUserName={session?.user?.name}
        initialDisplayName={displayName}
        initialReminderSaved={reminderSaved}
        challengeComparison={challengeComparison}
      />
    );
  }

  if (!question) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-sm font-black text-gray-800 m-0">আজকের প্রশ্ন এখনো তৈরি হয়নি</p>
        <p className="text-xs text-gray-500 mt-1 mb-0">একটু পরে আবার দেখো।</p>
      </div>
    );
  }

  const dateLabel = dhakaDateLabelFromStr(data.date);
  const isToday = data.date === todayDhaka();

  return (
    <div className="min-h-screen bg-[#FAF8F3] pb-20">
      <section className="bg-[#FFF9EE] border-b border-[#C5A880]/50 text-[#1A2E2A] pt-8 pb-14 px-4">
        <div className="max-w-2xl mx-auto space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-[11px] font-bold text-[#0B5A54] m-0">{dateLabel}</p>
              <h1 className="text-2xl sm:text-3xl font-black text-[#1A2E2A] m-0">আজকের ১০</h1>
              <p className="text-[#1A2E2A]/75 text-xs m-0">{data.theme} · সবাই একই ১০টি প্রশ্ন পান</p>
            </div>
            <div className="text-right">
              <span className="text-2xl font-black text-[#0B5A54] flex items-center justify-end gap-1.5">
                <Clock className="w-4 h-4" aria-hidden="true" /> {mmss(elapsed)}
              </span>
              <span className="text-[10px] text-[#1A2E2A]/70 block">স্টপওয়াচ — সময়সীমা নেই, শেষ হলেও টেস্ট থামে না</span>
            </div>
          </div>

          {/* Always-visible high-contrast progress bar */}
          <div className="sticky top-0 z-20 rounded-xl bg-white/95 border border-[#C5A880]/50 px-3 py-2 shadow-2xs">
            <div className="flex items-center justify-between text-xs font-black text-[#0B5A54] mb-1">
              <span>অগ্রগতি: {toBnDigits(answeredCount)}/{toBnDigits(total)}</span>
              <span>বাকি {toBnDigits(Math.max(0, total - answeredCount))}টি প্রশ্ন</span>
            </div>
            <div className="h-2.5 bg-[#C5A880]/30 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#0B5A54] rounded-full transition-all"
                style={{ width: `${total ? (answeredCount / total) * 100 : 0}%` }}
              />
            </div>
          </div>

          {incomingChallenge && (
            <p className="text-xs font-bold text-[#1A2E2A] bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 m-0">
              {incomingChallenge.creatorName} আপনাকে এই সেটে চ্যালেঞ্জ করেছেন (তাঁর স্কোর:{' '}
              {toBnDigits(incomingChallenge.creatorScore)}/{toBnDigits(incomingChallenge.creatorTotal)})!
            </p>
          )}

          {resumedBanner && (
            <p className="text-[11px] font-bold text-[#0B5A54] bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-1.5 m-0">
              আগের জায়গা থেকে চালিয়ে যাওয়া হচ্ছে ({toBnDigits(answeredCount)}/{toBnDigits(total)} সম্পন্ন)।
            </p>
          )}
        </div>
      </section>

      <div className="max-w-2xl mx-auto px-4 -mt-8 space-y-4">
        <article className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="w-6 h-6 rounded-lg bg-emerald-700 text-white flex items-center justify-center font-bold text-[11px]">
              {toBnDigits(current + 1)}
            </span>
            {question.topicLabelBn ? (
              <span className="text-[10px] font-bold text-cyan-800 bg-cyan-50 border border-cyan-100 rounded-full px-2 py-0.5">
                {question.topicLabelBn}
              </span>
            ) : null}
            {question.repeatCount > 1 ? (
              <span className="text-[10px] font-black text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 flex items-center gap-1">
                <Flame className="w-3 h-3" aria-hidden="true" /> রিপিট: {toBnDigits(question.repeatCount)} বার
              </span>
            ) : null}
          </div>

          <h2 className="text-sm sm:text-base font-bold text-gray-900 leading-relaxed m-0">
            {question.question}
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(question.options || []).map((opt: string, i: number) => {
              const selected = answers[question.sourceId];
              const fb = checkResults[question.sourceId];
              const isMine = selected === i;
              const isCorrectOpt = fb && fb.correctIndex === i;
              const isWrongMine = fb && isMine && !fb.isCorrect;

              const style = isCorrectOpt
                ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-bold'
                : isWrongMine
                  ? 'border-rose-400 bg-rose-50 text-rose-950 font-bold'
                  : isMine
                    ? 'border-emerald-500 bg-emerald-50 text-emerald-950 font-bold'
                    : 'border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-800';

              return (
                <button
                  key={i}
                  type="button"
                  disabled={selected !== undefined}
                  onClick={() => handleSelectOption(question.sourceId, i)}
                  className={`p-3 rounded-xl text-left text-xs sm:text-sm transition-all flex items-center gap-2 border cursor-pointer disabled:cursor-default ${style}`}
                >
                  <span className="w-5 h-5 rounded-full border border-current text-[10px] font-black flex items-center justify-center shrink-0">
                    {OPTION_LETTERS[i] || toBnDigits(i + 1)}
                  </span>
                  <span className="flex-1">{opt}</span>
                  {isCorrectOpt && <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />}
                  {isWrongMine && <XCircle className="w-4 h-4 text-rose-600 shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>

          {/* Instant explanation feedback (lazy loaded on first check) */}
          {checkingId === question.sourceId && (
            <p className="text-xs text-slate-500 m-0 pt-1">উত্তর ও ব্যাখ্যা লোড হচ্ছে…</p>
          )}
          {checkResults[question.sourceId] && (
            <Daily10Explanation feedback={checkResults[question.sourceId]} />
          )}
        </article>

        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            disabled={current === 0}
            onClick={() => goToQuestion(current - 1)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-bold text-gray-800 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed hover:border-gray-300"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            আগের
          </button>

          {current === total - 1 ? (
            <button
              type="button"
              disabled={submitting}
              onClick={submit}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-black border-none cursor-pointer disabled:opacity-60"
            >
              <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
              {submitting ? 'জমা হচ্ছে…' : 'ফলাফল দেখুন'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => goToQuestion(current + 1)}
              className="inline-flex items-center gap-1.5 px-5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-black border-none cursor-pointer"
            >
              পরের প্রশ্ন <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* quick jump */}
        <div className="flex flex-wrap gap-1.5 pb-4">
          {questions.map((q, i) => {
            const answered = answers[q.sourceId] !== undefined;
            return (
              <button
                key={q.sourceId}
                type="button"
                onClick={() => goToQuestion(i)}
                aria-label={`প্রশ্ন ${i + 1}`}
                className={`w-7 h-7 rounded-lg text-[10px] font-black border transition-all cursor-pointer ${
                  i === current
                    ? 'bg-[#0B5A54] text-[#FFF9EE] border-[#0B5A54]'
                    : answered
                      ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                      : 'bg-white text-gray-400 border-gray-200'
                }`}
              >
                {toBnDigits(i + 1)}
              </button>
            );
          })}
        </div>

        {!isToday ? (
          <p className="text-[10px] text-gray-400 text-center">
            এটা {dateLabel} তারিখের সেট।
          </p>
        ) : null}
      </div>
    </div>
  );
}
