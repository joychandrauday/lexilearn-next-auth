'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { toast } from 'sonner';
import { toBnDigits } from '../../lib/bn-digits';
import { track } from '@vercel/analytics';
import { trackGa4Event } from '../../lib/analytics/ga4';
import ShareCardButton from '../ShareCardButton';
import LeaderboardPanel from './LeaderboardPanel';
import WeakTopicCards from '../Plan/WeakTopicCards';
import { askOwlAI, publishOwlContext } from '../../lib/ai/page-context';

interface PlayerQuestion {
  sourceId: string;
  question: string;
  options: string[];
  subjectKey: string | null;
  subjectLabelBn: string;
  topicKey: string | null;
  topicLabelBn: string;
  isPractice: boolean;
  repeatCount: number;
}

interface PlayerSet {
  slug: string;
  level: string;
  titleBn: string;
  categorySlug: string;
  trackLabelBn: string;
  durationMinutes: number;
  negativeMark: number;
  totalQuestions: number;
}

interface ReviewItem {
  sourceId: string;
  question: string;
  options: string[];
  selectedIndex: number;
  isCorrect: boolean | null;
  correctAnswer: string;
  correctIndex: number;
  explanationBn: string;
  subjectKey: string;
  subjectLabelBn: string;
  topicKey: string | null;
  topicLabelBn: string;
  isPractice: boolean;
  exam: string | null;
  year: number | null;
  examTags: string[];
}

const LETTERS = ['ক', 'খ', 'গ', 'ঘ', 'ঙ'];

function fmtClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return toBnDigits(`${m}:${String(s).padStart(2, '0')}`);
}

function getGuestId(): string {
  try {
    let id = localStorage.getItem('owlprep-guest-id');
    if (!id) {
      id = `guest-${Math.random().toString(36).slice(2, 10)}-${Date.now().toString(36)}`;
      localStorage.setItem('owlprep-guest-id', id);
    }
    return id;
  } catch {
    return 'guest-unknown';
  }
}

export default function TestPlayer({ setId }: { setId: string }) {
  const { data: session } = useSession();
  const [set, setSet] = useState<PlayerSet | null>(null);
  const [questions, setQuestions] = useState<PlayerQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [started, setStarted] = useState(false);
  const [instant, setInstant] = useState(false);
  const [strict, setStrict] = useState(false);
  const [current, setCurrent] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [marked, setMarked] = useState<Record<string, boolean>>({});
  const [instantResults, setInstantResults] = useState<Record<string, { isCorrect: boolean; correctIndex: number; explanationBn: string }>>({});
  const [elapsed, setElapsed] = useState(0);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<any>(null);
  const restoredRef = useRef(false);
  const submittedRef = useRef(false);

  const storageKey = `owlprep-test-${setId}`;

  // ---- Load set (no answers in payload) ----
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/tests/${encodeURIComponent(setId)}`);
        const json = await res.json().catch(() => null);
        if (cancelled) return;
        if (!res.ok || !json?.success) {
          setLoadError(json?.error || 'টেস্টটি লোড করা যায়নি — আবার চেষ্টা করো');
          return;
        }
        setSet(json.set);
        setQuestions(json.questions || []);
        // Restore progress after refresh.
        if (!restoredRef.current) {
          restoredRef.current = true;
          try {
            const raw = localStorage.getItem(storageKey);
            if (raw) {
              const saved = JSON.parse(raw);
              if (saved && saved.setId === setId && !saved.submitted) {
                setAnswers(saved.answers || {});
                setMarked(saved.marked || {});
                setCurrent(typeof saved.current === 'number' ? saved.current : 0);
                setElapsed(typeof saved.elapsed === 'number' ? saved.elapsed : 0);
                setInstant(Boolean(saved.instant));
                setStrict(Boolean(saved.strict));
                setStarted(true);
              }
            }
          } catch {
            /* ignore corrupt progress */
          }
        }
      } catch {
        if (!cancelled) setLoadError('টেস্টটি লোড করা যায়নি — ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করো');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setId]);

  // ---- Merge guest attempts after login ----
  useEffect(() => {
    const email = session?.user?.email;
    if (!email) return;
    try {
      const guestId = localStorage.getItem('owlprep-guest-id');
      const attemptsRaw = localStorage.getItem('owlprep-guest-attempts');
      const mergedFor = localStorage.getItem('owlprep-guest-merged-for');
      if (!guestId || !attemptsRaw || mergedFor === guestId) return;
      fetch('/api/tests/merge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ guestId }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((json) => {
          if (json?.success) {
            localStorage.setItem('owlprep-guest-merged-for', guestId);
            localStorage.removeItem('owlprep-guest-attempts');
            if (json.merged > 0) toast.success('আগের টেস্টের ফল তোমার অ্যাকাউন্টে যোগ করা হয়েছে');
          }
        })
        .catch(() => {});
    } catch {
      /* ignore */
    }
  }, [session]);

  // ---- Timer: counts up; never auto-closes (overtime is recorded) ----
  const durationSec = (set?.durationMinutes || 60) * 60;
  const overBy = Math.max(0, elapsed - durationSec);
  useEffect(() => {
    if (!started || result || submittedRef.current) return;
    const t = setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => clearInterval(t);
  }, [started, result]);

  // Optional strict mode: auto-submit when time runs out.
  useEffect(() => {
    if (strict && started && !result && elapsed >= durationSec && durationSec > 0) {
      submit();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [strict, started, elapsed, result]);

  // ---- Persist progress (resume after refresh) ----
  useEffect(() => {
    if (!started || result) return;
    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify({ setId, answers, marked, current, elapsed, instant, strict, submitted: false })
      );
    } catch {
      /* ignore */
    }
  }, [started, result, answers, marked, current, elapsed, instant, strict, storageKey, setId]);

  const currentQ = questions[current];
  const answeredCount = Object.keys(answers).length;
  const blankCount = questions.length - answeredCount;

  const selectOption = useCallback(
    async (q: PlayerQuestion, idx: number) => {
      if (result || instantResults[q.sourceId]) return;
      if (!instant && answers[q.sourceId] !== undefined) return;
      setAnswers((p) => ({ ...p, [q.sourceId]: idx }));
      if (instant) {
        try {
          const res = await fetch('/api/tests/check', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sourceId: q.sourceId, selectedIndex: idx }),
          });
          const json = await res.json().catch(() => null);
          if (res.ok && json?.success) {
            setInstantResults((p) => ({
              ...p,
              [q.sourceId]: { isCorrect: Boolean(json.isCorrect), correctIndex: json.correctIndex, explanationBn: json.explanationBn || '' },
            }));
          }
        } catch {
          toast.error('উত্তর যাচাই করা যায়নি — সংযোগ দেখে আবার চেষ্টা করো');
        }
      }
    },
    [answers, instant, instantResults, result]
  );

  const submit = useCallback(async () => {
    if (submittedRef.current || !set) return;
    submittedRef.current = true;
    setSubmitting(true);
    setConfirmOpen(false);
    try {
      const payload = questions.map((q) => ({
        sourceId: q.sourceId,
        selectedIndex: answers[q.sourceId] !== undefined ? answers[q.sourceId] : -1,
      }));
      const res = await fetch('/api/tests/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          setSlug: set.slug,
          answers: payload,
          timeSeconds: elapsed,
          guestId: session?.user?.email ? undefined : getGuestId(),
          instant,
        }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        submittedRef.current = false;
        toast.error(json?.error || 'জমা দেওয়া যায়নি — আবার চেষ্টা করো');
        return;
      }
      setResult(json.result);
      try {
        track(set.level === 'mock' ? 'mock_complete' : 'topic_test_complete', {
          setSlug: set.slug,
          level: set.level,
          netScore: json.result.netScore,
        });
        if (set.level === 'mock') {
          trackGa4Event('mock_complete', {
            set_slug: set.slug,
            net_score: json.result.netScore,
          });
        }
      } catch {
        /* ignore */
      }
      try {
        localStorage.removeItem(storageKey);
      } catch {
        /* ignore */
      }
      if (json.isGuest) {
        try {
          const prev = JSON.parse(localStorage.getItem('owlprep-guest-attempts') || '[]');
          prev.push({ setSlug: set.slug, at: new Date().toISOString(), netScore: json.result.netScore });
          localStorage.setItem('owlprep-guest-attempts', JSON.stringify(prev.slice(-20)));
        } catch {
          /* ignore */
        }
      }
      window.scrollTo({ top: 0 });
    } catch {
      submittedRef.current = false;
      toast.error('জমা দেওয়া যায়নি — সংযোগ দেখে আবার চেষ্টা করো');
    } finally {
      setSubmitting(false);
    }
  }, [answers, elapsed, instant, questions, session, set, storageKey]);

  const weakLinks = useMemo(() => {
    if (!result?.review || !set) return [] as Array<{ topicKey: string; subjectKey: string; labelBn: string; wrong: number }>;
    const map = new Map<string, { subjectKey: string; labelBn: string; wrong: number }>();
    for (const r of result.review as ReviewItem[]) {
      if (r.isCorrect === false && r.topicKey) {
        const cur = map.get(r.topicKey) || { subjectKey: r.subjectKey, labelBn: r.topicLabelBn, wrong: 0 };
        cur.wrong += 1;
        map.set(r.topicKey, cur);
      }
    }
    return [...map.entries()]
      .filter(([, v]) => v.wrong >= 2)
      .sort((a, b) => b[1].wrong - a[1].wrong)
      .slice(0, 5)
      .map(([topicKey, v]) => ({ topicKey, subjectKey: v.subjectKey, labelBn: v.labelBn, wrong: v.wrong }));
  }, [result, set]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="font-bold text-slate-700">টেস্ট লোড হচ্ছে…</p>
      </div>
    );
  }

  if (loadError || !set) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center space-y-3">
        <h1 className="text-lg font-black text-slate-900 m-0">টেস্টটি শুরু করা যায়নি</h1>
        <p className="text-sm text-slate-600 m-0">{loadError || 'কিছু একটা ভুল হয়েছে'}</p>
        <Link href="/prepare" className="inline-block text-sm font-bold text-[#0F766E] hover:underline">
          প্রস্তুতি পেজে ফিরে যাও
        </Link>
      </div>
    );
  }

  // ---------- Result screen ----------
  if (result) {
    const neg = result.negativeMark;
    return (
      <div className="max-w-4xl mx-auto px-4 py-6 sm:py-10 space-y-6">
        <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <p className="m-0 text-[11px] font-bold tracking-wide text-[#0F766E] uppercase">{set.titleBn}</p>
          <h1 className="m-0 mt-1 text-2xl font-black text-slate-900">
            নেট স্কোর {toBnDigits(result.netScore)}
            <span className="text-base font-bold text-slate-500"> / {toBnDigits(result.total)}</span>
          </h1>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-4">
            {[
              { label: 'সঠিক', value: result.correct },
              { label: 'ভুল', value: result.wrong },
              { label: 'খালি', value: result.blank },
              { label: 'সময়', value: fmtClock(result.timeSeconds) },
            ].map((x) => (
              <div key={x.label} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-center">
                <div className="text-[11px] font-bold text-slate-500">{x.label}</div>
                <div className="text-lg font-black text-slate-900">{typeof x.value === 'number' ? toBnDigits(x.value) : x.value}</div>
              </div>
            ))}
          </div>
          <p className="m-0 mt-3 text-xs text-slate-500 leading-relaxed">
            নেগেটিভ মার্কিং: প্রতিটি ভুলে {toBnDigits(String(neg))} কাটা গেছে। হিসাব: {toBnDigits(result.correct)} সঠিক −{' '}
            {toBnDigits(result.wrong)} × {toBnDigits(String(neg))} = {toBnDigits(result.netScore)}
            {result.overtimeSeconds > 0 && (
              <>
                {' · '}
                <span className="font-bold text-rose-600">অতিরিক্ত সময় {fmtClock(result.overtimeSeconds)}</span>
              </>
            )}
          </p>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <ShareCardButton
              fileName="owlprep-test-result.png"
              label="স্কোর কার্ড শেয়ার করো"
              card={{
                kicker: set.level === 'mock' ? 'ফুল মক টেস্ট' : set.level === 'subject' ? 'বিষয়ভিত্তিক সেট' : 'টপিক টেস্ট',
                headline: `${set.titleBn} — নেট স্কোর ${toBnDigits(result.netScore)}`,
                lines: [
                  `সঠিক ${toBnDigits(result.correct)} · ভুল ${toBnDigits(result.wrong)} · খালি ${toBnDigits(result.blank)}`,
                  `সময় ${fmtClock(result.timeSeconds)} · OwlPrep (growwithowl.com)`,
                ],
              }}
            />
            {!session?.user?.email && (
              <Link
                href={`/login?callbackUrl=${encodeURIComponent(`/tests/${set.slug}`)}`}
                className="text-xs font-bold text-[#0F766E] hover:underline"
              >
                লগইন করো — এই ফল ও ভুলগুলো সংরক্ষণ হবে
              </Link>
            )}
          </div>
        </section>

        {result.sectionStats?.length > 1 && (
          <section className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="m-0 text-base font-black text-slate-900">বিষয় অনুযায়ী ফল</h2>
            <div className="mt-3 space-y-2">
              {(result.sectionStats as any[]).map((s) => (
                <div key={s.subjectKey} className="flex items-center justify-between gap-3 text-sm border-b border-slate-100 pb-2 last:border-0">
                  <span className="font-bold text-slate-800">{s.labelBn}</span>
                  <span className="text-slate-600 text-xs sm:text-sm">
                    সঠিক {toBnDigits(s.correct)} · ভুল {toBnDigits(s.wrong)} · খালি {toBnDigits(s.blank)}{' '}
                    <strong className="text-slate-900">= {toBnDigits(s.netScore)}</strong>
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {set.level === 'mock' && <LeaderboardPanel setSlug={set.slug} />}

        {weakLinks.length > 0 && (
          <WeakTopicCards
            sessionItems={(result.review as ReviewItem[]).map((r) => ({
              topicKey: r.topicKey,
              subjectKey: r.subjectKey,
              isCorrect: r.isCorrect,
            }))}
            exam={set.categorySlug}
            titleBn="এই মক/টেস্ট থেকে দুর্বল টপিকের পরিকল্পনা"
          />
        )}

        <section className="space-y-4">
          <h2 className="m-0 text-base font-black text-slate-900">উত্তরপত্র ও ব্যাখ্যা</h2>
          {(result.review as ReviewItem[]).map((r, i) => (
            <article key={r.sourceId} className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <span className="text-[11px] font-bold text-slate-400">প্রশ্ন {toBnDigits(i + 1)}</span>
                <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">{r.topicLabelBn}</span>
                {r.isPractice ? (
                  <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">অনুশীলনী প্রশ্ন</span>
                ) : (
                  r.exam && (
                    <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#0F766E]/10 text-[#0F766E] border border-[#0F766E]/20">
                      {r.exam}
                      {r.year ? ` (${toBnDigits(r.year)})` : ''}
                    </span>
                  )
                )}
                <span
                  className={`text-[11px] font-bold px-2 py-0.5 rounded ${
                    r.isCorrect === true
                      ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                      : r.isCorrect === false
                        ? 'bg-rose-50 text-rose-800 border border-rose-200'
                        : 'bg-slate-100 text-slate-600 border border-slate-200'
                  }`}
                >
                  {r.isCorrect === true ? 'সঠিক' : r.isCorrect === false ? 'ভুল' : 'খালি'}
                </span>
              </div>
              <h3 className="m-0 text-[15px] font-bold text-slate-900 leading-relaxed">{r.question}</h3>
              <div className="grid sm:grid-cols-2 gap-2 mt-3">
                {r.options.map((opt, oi) => {
                  let cls = 'border-slate-100 bg-slate-50 text-slate-400';
                  if (oi === r.correctIndex) cls = 'border-[#0F766E] bg-[#0F766E]/10 text-slate-900 font-bold';
                  else if (oi === r.selectedIndex && r.isCorrect === false) cls = 'border-rose-400 bg-rose-50 text-rose-900 font-bold';
                  return (
                    <div key={oi} className={`text-sm px-3 py-2 rounded-xl border flex items-center gap-2 ${cls}`}>
                      <span className="w-5 h-5 shrink-0 rounded-full border border-current text-[11px] font-bold flex items-center justify-center">
                        {LETTERS[oi] || toBnDigits(oi + 1)}
                      </span>
                      <span>{opt}</span>
                    </div>
                  );
                })}
              </div>
              {r.explanationBn && <p className="m-0 mt-3 text-[13px] leading-relaxed text-slate-700">{r.explanationBn}</p>}
              <button
                type="button"
                onClick={() =>
                  askOwlAI({
                    prompt: `এই প্রশ্নে ${r.isCorrect === false ? 'আমার উত্তর কেন ভুল হয়েছে এবং ' : ''}সঠিক উত্তর মনে রাখার কৌশল কী?`,
                    context: {
                      surface: 'test_review',
                      categorySlug: set.categorySlug,
                      subjectKey: r.subjectKey,
                      topicKey: r.topicKey || undefined,
                      topicLabelBn: r.topicLabelBn,
                      entity: {
                        type: 'mcq',
                        id: r.sourceId,
                        title: r.question.slice(0, 120),
                        question: r.question,
                        options: r.options,
                        userSelected: r.selectedIndex >= 0 ? r.options[r.selectedIndex] : undefined,
                        correctAnswer: r.correctAnswer,
                        explanation: r.explanationBn,
                        isRevealed: true,
                      },
                    },
                  })
                }
                className="mt-2.5 inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50/60 px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-100 cursor-pointer"
              >
                Owl AI ব্যাখ্যা →
              </button>
            </article>
          ))}
        </section>
      </div>
    );
  }

  // ---------- Start screen ----------
  if (!started) {
    const isTopic = set.level === 'topic';
    return (
      <div className="max-w-3xl mx-auto px-4 py-10">
        <section className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-4">
          <div>
            <p className="m-0 text-[11px] font-bold tracking-wide text-[#0F766E] uppercase">
              {set.level === 'mock' ? 'ফুল মক টেস্ট' : set.level === 'subject' ? 'বিষয়ভিত্তিক সেট' : 'টপিক টেস্ট'}
              {set.trackLabelBn ? ` · ${set.trackLabelBn}` : ''}
            </p>
            <h1 className="m-0 mt-1 text-2xl font-black text-slate-900 leading-snug">{set.titleBn}</h1>
          </div>
          <div className="grid grid-cols-3 gap-3">
            {[
              { label: 'প্রশ্ন', value: `${toBnDigits(set.totalQuestions)}টা` },
              { label: 'সময়', value: `${toBnDigits(set.durationMinutes)} মিনিট` },
              { label: 'নেগেটিভ', value: set.negativeMark ? `−${toBnDigits(String(set.negativeMark))}` : 'নেই' },
            ].map((x) => (
              <div key={x.label} className="bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-center">
                <div className="text-[11px] font-bold text-slate-500">{x.label}</div>
                <div className="text-base font-black text-slate-900">{x.value}</div>
              </div>
            ))}
          </div>
          <p className="m-0 text-sm text-slate-600 leading-relaxed">
            সময় শেষ হলেও টেস্ট বন্ধ হবে না — অতিরিক্ত সময় গোনা হবে এবং রেজাল্টে দেখানো হবে। মাঝখানে রিফ্রেশ করলেও উত্তর
            থেকে যাবে।
          </p>

          {isTopic && (
            <fieldset className="border border-slate-200 rounded-xl p-3.5">
              <legend className="px-1 text-xs font-black text-slate-800">উত্তরের ফল কখন দেখবে?</legend>
              <label className="flex items-center gap-2 text-sm text-slate-700 py-1 cursor-pointer">
                <input type="radio" name="fbmode" checked={!instant} onChange={() => setInstant(false)} className="accent-[#0F766E]" />
                শেষে একসাথে রেজাল্ট (আসল পরীক্ষার মতো)
              </label>
              <label className="flex items-center gap-2 text-sm text-slate-700 py-1 cursor-pointer">
                <input type="radio" name="fbmode" checked={instant} onChange={() => setInstant(true)} className="accent-[#0F766E]" />
                সাথে সাথে ঠিক/ভুল দেখো (শেখার জন্য)
              </label>
            </fieldset>
          )}

          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
            <input type="checkbox" checked={strict} onChange={(e) => setStrict(e.target.checked)} className="accent-[#0F766E]" />
            কঠোর মোড — সময় শেষ হলেই স্বয়ংক্রিয় জমা (আসল পরীক্ষার অনুশীলন)
          </label>

          <button
            type="button"
            onClick={() => {
              try {
                track('topic_test_start', { setSlug: set.slug, level: set.level });
                if (set.level === 'mock') {
                  trackGa4Event('mock_start', { set_slug: set.slug });
                }
              } catch {
                /* ignore */
              }
              setStarted(true);
            }}
            className="w-full sm:w-auto rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-black px-6 py-3 text-sm"
          >
            টেস্ট শুরু করো
          </button>
          {!session?.user?.email && (
            <p className="m-0 text-xs text-slate-500">
              লগইন ছাড়াই টেস্ট দিতে পারবে। <Link href={`/login?callbackUrl=${encodeURIComponent(`/tests/${set.slug}`)}`} className="font-bold text-[#0F766E] hover:underline">লগইন</Link> করলে ভুলগুলো ভুলের খাতায় যুক্ত হবে।
            </p>
          )}
        </section>
      </div>
    );
  }

  // ---------- Player ----------
  if (!currentQ) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <p className="font-bold text-slate-700">এই সেটে কোনো প্রশ্ন নেই</p>
      </div>
    );
  }
  const remaining = durationSec - elapsed;
  const picked = answers[currentQ.sourceId];
  const instantRes = instantResults[currentQ.sourceId];

  useEffect(() => {
    if (!started || result || !currentQ) return;
    publishOwlContext({
      route: `/tests/${set.slug}`,
      surface: instantRes ? 'test_review' : 'test_active',
      categorySlug: set.categorySlug,
      subjectKey: currentQ.subjectKey || undefined,
      topicKey: currentQ.topicKey || undefined,
      topicLabelBn: currentQ.topicLabelBn,
      entity: {
        type: 'mcq',
        id: currentQ.sourceId,
        title: currentQ.question.slice(0, 120),
        question: currentQ.question,
        options: currentQ.options,
        userSelected: picked !== undefined ? currentQ.options[picked] : undefined,
        correctAnswer: instantRes ? currentQ.options[instantRes.correctIndex] : undefined,
        explanation: instantRes?.explanationBn,
        isRevealed: Boolean(instantRes),
      },
    });
    return () => {
      publishOwlContext(null);
    };
  }, [started, result, currentQ, instantRes, picked, set.slug, set.categorySlug]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-5 sm:py-8">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h1 className="m-0 text-base sm:text-lg font-black text-slate-900">{set.titleBn}</h1>
        <div className="flex items-center gap-2">
          <span
            className={`text-sm font-black px-3 py-1.5 rounded-xl border ${
              overBy > 0 ? 'border-rose-300 bg-rose-50 text-rose-700' : remaining <= 60 ? 'border-amber-300 bg-amber-50 text-amber-800' : 'border-slate-200 bg-white text-slate-800'
            }`}
            aria-live="polite"
          >
            {overBy > 0 ? `অতিরিক্ত ${fmtClock(overBy)}` : fmtClock(remaining)}
          </span>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-xs font-black px-4 py-2"
          >
            জমা দাও
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-[1fr_300px] gap-4 items-start">
        <section className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-6">
          <div className="flex flex-wrap items-center gap-2 mb-3">
            <span className="text-[11px] font-bold text-slate-400">
              প্রশ্ন {toBnDigits(current + 1)} / {toBnDigits(questions.length)}
            </span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700">{currentQ.subjectLabelBn}</span>
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#C5A880]/20 text-[#7a5f36] border border-[#C5A880]/40">{currentQ.topicLabelBn}</span>
            {currentQ.isPractice && (
              <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-amber-50 text-amber-800 border border-amber-200">অনুশীলনী প্রশ্ন</span>
            )}
          </div>
          <h2 className="m-0 text-base sm:text-lg font-bold text-slate-900 leading-relaxed">{currentQ.question}</h2>

          <div className="grid sm:grid-cols-2 gap-2.5 mt-4">
            {currentQ.options.map((opt, oi) => {
              let cls = 'border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800';
              if (instantRes) {
                if (oi === instantRes.correctIndex) cls = 'border-[#0F766E] bg-[#0F766E]/10 text-slate-900 font-bold';
                else if (picked === oi && !instantRes.isCorrect) cls = 'border-rose-400 bg-rose-50 text-rose-900 font-bold';
                else cls = 'border-slate-100 bg-slate-50 text-slate-400';
              } else if (picked === oi) {
                cls = 'border-[#0F766E] bg-[#0F766E]/10 text-slate-900 font-bold';
              }
              return (
                <button
                  key={oi}
                  type="button"
                  disabled={Boolean(instantRes)}
                  onClick={() => selectOption(currentQ, oi)}
                  className={`text-left text-sm px-3.5 py-3 rounded-xl border transition flex items-center gap-2.5 ${cls}`}
                >
                  <span className="w-6 h-6 shrink-0 rounded-full border border-current text-[11px] font-bold flex items-center justify-center">
                    {LETTERS[oi] || toBnDigits(oi + 1)}
                  </span>
                  <span>{opt}</span>
                </button>
              );
            })}
          </div>

          {instantRes && (
            <div className="mt-4 rounded-xl border border-[#C5A880]/50 bg-[#C5A880]/10 px-3.5 py-3 text-sm text-slate-800">
              <p className="m-0 font-bold text-xs">
                {instantRes.isCorrect ? 'সঠিক উত্তর!' : 'ভুল উত্তর — সঠিক উত্তরটি সবুজে দেখানো হয়েছে'}
              </p>
              {instantRes.explanationBn && <p className="m-0 mt-1.5 text-[13px] leading-relaxed text-slate-700">{instantRes.explanationBn}</p>}
              <button
                type="button"
                onClick={() =>
                  askOwlAI({
                    prompt: `এই প্রশ্নটির কনসেপ্ট ও ট্র্যাপ সহজভাবে বুঝিয়ে দিন: "${currentQ.question}"`,
                    context: {
                      surface: 'test_review',
                      categorySlug: set.categorySlug,
                      subjectKey: currentQ.subjectKey || undefined,
                      topicKey: currentQ.topicKey || undefined,
                      topicLabelBn: currentQ.topicLabelBn,
                      entity: {
                        type: 'mcq',
                        id: currentQ.sourceId,
                        title: currentQ.question.slice(0, 120),
                        question: currentQ.question,
                        options: currentQ.options,
                        userSelected: picked !== undefined ? currentQ.options[picked] : undefined,
                        correctAnswer: currentQ.options[instantRes.correctIndex],
                        explanation: instantRes.explanationBn,
                        isRevealed: true,
                      },
                    },
                  })
                }
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-bold text-emerald-800 hover:bg-emerald-50 cursor-pointer"
              >
                Owl AI দিয়ে বুঝুন →
              </button>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 mt-5 pt-4 border-t border-slate-100">
            <button
              type="button"
              disabled={current === 0}
              onClick={() => setCurrent((c) => Math.max(0, c - 1))}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-bold text-slate-800 disabled:opacity-40"
            >
              ← আগের
            </button>
            <button
              type="button"
              onClick={() =>
                setMarked((p) => ({ ...p, [currentQ.sourceId]: !p[currentQ.sourceId] }))
              }
              className={`rounded-xl px-4 py-2 text-sm font-bold border ${
                marked[currentQ.sourceId]
                  ? 'border-[#C5A880] bg-[#C5A880]/25 text-[#7a5f36]'
                  : 'border-slate-300 text-slate-700 hover:border-[#C5A880]'
              }`}
            >
              {marked[currentQ.sourceId] ? 'রিভিউতে দেওয়া হয়েছে' : 'রিভিউয়ের জন্য চিহ্নিত করো'}
            </button>
            <button
              type="button"
              disabled={current >= questions.length - 1}
              onClick={() => setCurrent((c) => Math.min(questions.length - 1, c + 1))}
              className="rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white px-4 py-2 text-sm font-bold disabled:opacity-40"
            >
              পরের →
            </button>
          </div>
        </section>

        <aside className="bg-white border border-slate-200 rounded-2xl p-4 lg:sticky lg:top-24">
          <p className="m-0 text-xs font-black text-slate-800">প্রশ্নের তালিকা</p>
          <p className="m-0 mt-0.5 text-[11px] text-slate-500">
            উত্তর দিয়েছ {toBnDigits(answeredCount)}টা · খালি {toBnDigits(blankCount)}টা
          </p>
          <div className="grid grid-cols-8 lg:grid-cols-5 gap-1.5 mt-3">
            {questions.map((q, i) => {
              const isAnswered = answers[q.sourceId] !== undefined;
              const isMarked = Boolean(marked[q.sourceId]);
              const isCurrent = i === current;
              return (
                <button
                  key={q.sourceId}
                  type="button"
                  onClick={() => setCurrent(i)}
                  className={`relative h-9 rounded-lg text-xs font-black border transition ${
                    isAnswered
                      ? 'bg-[#0F766E] text-white border-[#0F766E]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#0F766E]'
                  } ${isCurrent ? 'ring-2 ring-[#C5A880] ring-offset-1' : ''}`}
                >
                  {toBnDigits(i + 1)}
                  {isMarked && <span className="absolute top-0.5 right-0.5 w-1.5 h-1.5 rounded-full bg-[#C5A880]" />}
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setConfirmOpen(true)}
            className="mt-4 w-full rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-black px-4 py-2.5"
          >
            টেস্ট জমা দাও
          </button>
          <p className="m-0 mt-2 text-[11px] text-slate-400 leading-relaxed">
            সোনালি বিন্দু = রিভিউয়ের জন্য চিহ্নিত। উত্তর স্বয়ংক্রিয়ভাবে এই ডিভাইসে সংরক্ষিত থাকে।
          </p>
        </aside>
      </div>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-900/50 p-4" role="dialog" aria-modal="true">
          <div className="bg-white rounded-2xl w-full max-w-md p-5 space-y-3">
            <h2 className="m-0 text-base font-black text-slate-900">নিশ্চিত হয়ে জমা দিচ্ছ তো?</h2>
            <p className="m-0 text-sm text-slate-600 leading-relaxed">
              উত্তর দিয়েছ <strong>{toBnDigits(answeredCount)}টা</strong> · খালি আছে{' '}
              <strong className={blankCount > 0 ? 'text-rose-600' : ''}>{toBnDigits(blankCount)}টা</strong>
              {overBy > 0 && (
                <>
                  {' '}· <span className="font-bold text-rose-600">অতিরিক্ত সময় {fmtClock(overBy)}</span>
                </>
              )}
            </p>
            <p className="m-0 text-xs text-slate-500">ভুল উত্তরে নেগেটিভ নম্বর কাটা যাবে (প্রতি ভুলে −{toBnDigits(String(set.negativeMark))})।</p>
            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={submit}
                disabled={submitting}
                className="flex-1 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white font-black px-4 py-2.5 text-sm disabled:opacity-60"
              >
                {submitting ? 'জমা হচ্ছে…' : 'হ্যাঁ, জমা দাও'}
              </button>
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                disabled={submitting}
                className="rounded-xl border border-slate-300 font-bold px-4 py-2.5 text-sm text-slate-800"
              >
                ফিরে যাও
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
