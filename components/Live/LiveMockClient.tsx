'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useSearchParams } from 'next/navigation';
import { useSession } from 'next-auth/react';
import {
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  Lock,
  Play,
  ShieldCheck,
  Trophy,
  Users,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import { toBnDigits } from '@/lib/bn-digits';
import { dhakaDateLabelFromStr } from '@/lib/date-dhaka';
import { trackGa4Event } from '@/lib/analytics/ga4';

const ShareCardButton = dynamic(() => import('../ShareCardButton'), { ssr: false });
const WeakTopicCards = dynamic(() => import('../Plan/WeakTopicCards'), { ssr: false });

interface LiveMockMeta {
  id: string;
  slug: string;
  title: string;
  examTrack: string;
  trackLabelBn: string;
  scheduledDate: string;
  scheduledTime: string;
  startsAt: string;
  endsAt: string;
  durationMinutes: number;
  negativeMark: number;
  questionCount: number;
  joinedCount: number;
}

interface LiveQuestion {
  sourceId: string;
  question: string;
  options: string[];
  subjectLabelBn: string;
  topicLabelBn: string;
  sourceType: 'py' | 'practice';
  sourceLabelBn: string;
  examTagBn: string;
}

interface ReviewItem {
  index: number;
  sourceId: string;
  question: string;
  options: string[];
  selectedIndex: number;
  correctIndex: number;
  correctAnswer: string;
  isCorrect: boolean | null;
  explanationBn: string;
  topicLabelBn: string;
  subjectLabelBn: string;
  sourceType: 'py' | 'practice';
  sourceLabelBn: string;
  examTagBn: string;
}

interface MeritRow {
  rank: number;
  displayName: string;
  netScore: number;
  correct: number;
  wrong: number;
  timeSeconds: number;
  isSelf: boolean;
}

interface MeritPayload {
  totalParticipants: number;
  privateRank: number | null;
  meritList: MeritRow[];
}

const OPTION_LETTERS = ['ক', 'খ', 'গ', 'ঘ'];

function formatTimer(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) {
    return toBnDigits(`${h}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`);
  }
  return toBnDigits(`${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`);
}

export default function LiveMockClient({
  initialData,
}: {
  initialData?: { serverNow: string; featured: LiveMockMeta | null };
}) {
  const { data: session, status: sessionStatus } = useSession();
  const searchParams = useSearchParams();
  const slugParam = searchParams.get('mock') || '';

  const [loading, setLoading] = useState(!initialData);
  const [featured, setFeatured] = useState<LiveMockMeta | null>(initialData?.featured || null);
  const [upcoming, setUpcoming] = useState<LiveMockMeta[]>([]);
  const [recent, setRecent] = useState<LiveMockMeta[]>([]);
  const [serverOffsetMs, setServerOffsetMs] = useState(() =>
    initialData?.serverNow ? Date.parse(initialData.serverNow) - Date.now() : 0
  );
  const [nowMs, setNowMs] = useState(() =>
    initialData?.serverNow ? Date.parse(initialData.serverNow) : Date.now()
  );

  const [joined, setJoined] = useState(false);
  const [reminded, setReminded] = useState(false);
  const [guestEmail, setGuestEmail] = useState('');
  const [remindSubmitting, setRemindSubmitting] = useState(false);

  // Active exam runner state
  const [running, setRunning] = useState(false);
  const [isLateJoin, setIsLateJoin] = useState(false);
  const [questions, setQuestions] = useState<LiveQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [examEndsMs, setExamEndsMs] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Result state
  const [result, setResult] = useState<{
    correct: number;
    wrong: number;
    blank: number;
    netScore: number;
    timeSeconds: number;
    isLateJoin: boolean;
    meritOptIn: boolean;
    displayName: string;
    review: ReviewItem[];
  } | null>(null);
  const [merit, setMerit] = useState<MeritPayload | null>(null);
  const [optInName, setOptInName] = useState('');
  const [optingIn, setOptingIn] = useState(false);

  const autoSubmittedRef = useRef(false);
  const submitAnswersRef = useRef<(auto?: boolean) => Promise<void>>(async () => {});

  const loadState = useCallback(async (slugOverride?: string) => {
    if (!initialData || slugOverride || slugParam) {
      setLoading(true);
    }
    try {
      const targetSlug = slugOverride ?? slugParam;
      const url = targetSlug ? `/api/live?slug=${encodeURIComponent(targetSlug)}` : '/api/live';
      const res = await fetch(url, { cache: 'no-store' });
      const data = await res.json();
      if (data?.serverNow) {
        const srv = Date.parse(data.serverNow);
        if (!Number.isNaN(srv)) {
          setServerOffsetMs(srv - Date.now());
          setNowMs(srv);
        }
      }
      setFeatured(data?.featured || null);
      setUpcoming(data?.upcoming || []);
      setRecent(data?.recent || []);
      setReminded(Boolean(data?.reminded));
      setMerit(data?.merit || null);

      if (data?.attempt?.status === 'submitted') {
        setJoined(true);
        setRunning(false);
        setResult(data.attempt);
        setOptInName(data.attempt.displayName || '');
      } else if (data?.attempt?.status === 'in_progress') {
        setJoined(true);
        setResult(null);
      } else if (data?.attempt?.status === 'joined') {
        setJoined(true);
        setResult(null);
      } else {
        setJoined(false);
        setResult(null);
      }
    } catch {
      toast.error('লাইভ পরীক্ষার তথ্য লোড করা যায়নি');
    } finally {
      setLoading(false);
    }
  }, [slugParam]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  useEffect(() => {
    if (session?.user?.name && !optInName) {
      setOptInName(session.user.name);
    }
  }, [session?.user?.name, optInName]);

  // Tick server-synced clock every second
  useEffect(() => {
    const id = setInterval(() => {
      setNowMs(Date.now() + serverOffsetMs);
    }, 1000);
    return () => clearInterval(id);
  }, [serverOffsetMs]);

  const startsAtMs = featured ? Date.parse(featured.startsAt) : 0;
  const endsAtMs = featured ? Date.parse(featured.endsAt) : 0;
  const phase: 'none' | 'upcoming' | 'live' | 'ended' = !featured
    ? 'none'
    : nowMs < startsAtMs
      ? 'upcoming'
      : nowMs < endsAtMs
        ? 'live'
        : 'ended';

  const secondsUntilStart = featured ? Math.max(0, Math.floor((startsAtMs - nowMs) / 1000)) : 0;
  const secondsRemaining = running && examEndsMs
    ? Math.max(0, Math.floor((examEndsMs - nowMs) / 1000))
    : featured
      ? Math.max(0, Math.floor((endsAtMs - nowMs) / 1000))
      : 0;

  // Auto-submit when timer hits 0 during active exam
  useEffect(() => {
    if (running && examEndsMs && nowMs >= examEndsMs && !autoSubmittedRef.current && !submitting) {
      autoSubmittedRef.current = true;
      void submitAnswersRef.current(true);
    }
  }, [running, examEndsMs, nowMs, submitting]);

  const handleJoin = async () => {
    if (!featured) return;
    try {
      const res = await fetch('/api/live/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mockId: featured.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || 'যোগ দেওয়া যায়নি');
        return;
      }
      setJoined(true);
      setFeatured((prev) => (prev ? { ...prev, joinedCount: data.joinedCount } : prev));
      trackGa4Event('live_join', { slug: featured.slug, exam_track: featured.examTrack });
      toast.success('আপনি পরীক্ষায় যোগ দিয়েছেন! শুরুর সময় হলেই প্রশ্ন খুলবে।');
    } catch {
      toast.error('যোগ দিতে সমস্যা হয়েছে');
    }
  };

  const handleStart = async () => {
    if (!featured) return;
    try {
      const res = await fetch('/api/live/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mockId: featured.id }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || 'পরীক্ষা শুরু করা যায়নি');
        if (data.code === 'ALREADY_SUBMITTED') {
          await loadState(featured.slug);
        }
        return;
      }

      if (data.serverNow) {
        const srv = Date.parse(data.serverNow);
        if (!Number.isNaN(srv)) setServerOffsetMs(srv - Date.now());
      }
      setQuestions(data.questions || []);
      const restored: Record<string, number> = {};
      for (const a of data.savedAnswers || []) {
        if (a?.sourceId && Number.isInteger(a.selectedIndex)) {
          restored[a.sourceId] = a.selectedIndex;
        }
      }
      setAnswers(restored);
      setCurrentIdx(0);
      setIsLateJoin(Boolean(data.isLateJoin));
      setExamEndsMs(Date.parse(data.endsAt));
      autoSubmittedRef.current = false;
      setRunning(true);
      trackGa4Event('live_start', {
        slug: featured.slug,
        exam_track: featured.examTrack,
        late_join: Boolean(data.isLateJoin),
      });
    } catch {
      toast.error('পরীক্ষা চালু করতে সমস্যা হয়েছে');
    }
  };

  const submitAnswers = useCallback(
    async (auto = false) => {
      if (!featured || submitting) return;
      setSubmitting(true);
      try {
        const payload = questions.map((q) => ({
          sourceId: q.sourceId,
          selectedIndex: Number.isInteger(answers[q.sourceId]) ? answers[q.sourceId] : -1,
        }));
        const res = await fetch('/api/live/submit', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mockId: featured.id,
            answers: payload,
            autoSubmitted: auto,
          }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          toast.error(data.error || 'জমা দেওয়া যায়নি');
          return;
        }
        setRunning(false);
        setResult(data.result);
        setMerit(data.merit);
        setOptInName(data.result?.displayName || session?.user?.name || '');
        trackGa4Event('live_complete', {
          slug: featured.slug,
          exam_track: featured.examTrack,
          score: data.result?.netScore ?? 0,
          correct: data.result?.correct ?? 0,
          auto_submitted: auto,
        });
        toast.success(auto ? 'সময় শেষ — আপনার উত্তর স্বয়ংক্রিয়ভাবে জমা হয়েছে!' : 'উত্তর সফলভাবে জমা হয়েছে!');
      } catch {
        toast.error('জমা দিতে সমস্যা হয়েছে');
      } finally {
        setSubmitting(false);
      }
    },
    [featured, submitting, questions, answers, session?.user?.name]
  );

  useEffect(() => {
    submitAnswersRef.current = submitAnswers;
  }, [submitAnswers]);

  const handleRemind = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!featured || remindSubmitting) return;
    setRemindSubmitting(true);
    try {
      const res = await fetch('/api/live/remind', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mockId: featured.id,
          email: session?.user?.email ? undefined : guestEmail.trim(),
          channel: 'all',
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || 'রিমাইন্ডার সেট করা যায়নি');
        return;
      }
      setReminded(true);
      toast.success(data.message || 'রিমাইন্ডার চালু হয়েছে!');
    } catch {
      toast.error('রিমাইন্ডার সেভ করতে সমস্যা হয়েছে');
    } finally {
      setRemindSubmitting(false);
    }
  };

  const handleMeritOptIn = async (optIn: boolean) => {
    if (!featured || optingIn) return;
    setOptingIn(true);
    try {
      const res = await fetch('/api/live/merit-optin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mockId: featured.id,
          optIn,
          displayName: optInName.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        toast.error(data.error || 'মেরিট লিস্ট আপডেট করা যায়নি');
        return;
      }
      setResult((prev) =>
        prev ? { ...prev, meritOptIn: data.meritOptIn, displayName: data.displayName } : prev
      );
      setMerit(data.merit);
      toast.success(
        optIn ? 'মেরিট লিস্টে আপনার নাম যুক্ত হয়েছে' : 'আপনার নাম মেরিট লিস্ট থেকে সরানো হয়েছে'
      );
    } catch {
      toast.error('মেরিট লিস্ট আপডেট করতে সমস্যা হয়েছে');
    } finally {
      setOptingIn(false);
    }
  };

  const answeredCount = useMemo(
    () => Object.values(answers).filter((v) => Number.isInteger(v) && v >= 0).length,
    [answers]
  );

  if (loading) {
    return (
      <div className="max-w-4xl mx-auto px-4 py-8">
        <div className="rounded-3xl border border-line bg-white p-6 sm:p-8 min-h-[320px] animate-pulse space-y-4">
          <div className="h-5 w-36 bg-slate-200 rounded-full" />
          <div className="h-8 w-3/4 bg-slate-200 rounded-xl" />
          <div className="h-24 w-full bg-slate-100 rounded-2xl" />
          <div className="h-12 w-48 bg-slate-200 rounded-xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-6 sm:py-10 space-y-6 font-sans text-ink">
      {/* Header Banner */}
      <div className="rounded-3xl border border-line bg-white p-5 sm:p-8 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-primary-tint border border-teal-200 px-3 py-1 text-xs font-black text-primary">
            <CalendarClock className="w-3.5 h-3.5" aria-hidden="true" />
            আজকের পরীক্ষা · লাইভ মক
          </span>
          {featured && (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-muted">
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              অংশগ্রহণ: {toBnDigits(featured.joinedCount)} জন
            </span>
          )}
        </div>

        {!featured ? (
          <div className="py-6 text-center space-y-3">
            <h1 className="text-2xl sm:text-3xl font-black text-ink m-0">আজকের লাইভ পরীক্ষা</h1>
            <p className="text-sm text-muted max-w-md mx-auto">
              এই মুহূর্তে কোনো নির্ধারিত লাইভ পরীক্ষা চালু নেই। ততক্ষণে আজকের ১০টি প্রশ্ন বা পূর্ণাঙ্গ মক টেস্ট অনুশীলন করতে পারেন।
            </p>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              <Link
                href="/daily-10"
                className="rounded-xl bg-primary px-5 py-2.5 text-sm font-black text-white no-underline hover:bg-primary-dark"
              >
                আজকের ১০ শুরু করুন →
              </Link>
              <Link
                href="/prepare"
                className="rounded-xl border border-line bg-cream px-5 py-2.5 text-sm font-bold text-ink no-underline"
              >
                সব পরীক্ষা দেখুন
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-5">
            <div>
              <p className="text-xs font-bold text-primary m-0 mb-1">{featured.trackLabelBn}</p>
              <h1 className="text-2xl sm:text-3xl font-black text-ink m-0 leading-snug">
                {featured.title}
              </h1>
              <div className="mt-3 flex flex-wrap gap-2 text-xs font-bold text-muted">
                <span className="rounded-lg bg-cream border border-line px-2.5 py-1">
                  📅 {dhakaDateLabelFromStr(featured.scheduledDate, { day: 'numeric', month: 'long', year: 'numeric' })}
                </span>
                <span className="rounded-lg bg-cream border border-line px-2.5 py-1">
                  🕒 {toBnDigits(featured.scheduledTime)} (বাংলাদেশ সময়)
                </span>
                <span className="rounded-lg bg-cream border border-line px-2.5 py-1">
                  📝 {toBnDigits(featured.questionCount)}টি যাচাইকৃত প্রশ্ন
                </span>
                <span className="rounded-lg bg-cream border border-line px-2.5 py-1">
                  ⏱ {toBnDigits(featured.durationMinutes)} মিনিট
                </span>
                <span className="rounded-lg bg-cream border border-line px-2.5 py-1">
                  নেগেটিভ: -{toBnDigits(featured.negativeMark.toFixed(2))}
                </span>
              </div>
            </div>

            {/* PHASE: UPCOMING COUNTDOWN */}
            {phase === 'upcoming' && !result && (
              <div className="rounded-2xl border border-line bg-cream p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold text-muted m-0">পরীক্ষা শুরু হতে বাকি</p>
                    <p
                      className="text-3xl sm:text-4xl font-black text-primary tracking-wider m-0 mt-1 tabular-nums"
                      data-testid="live-countdown"
                    >
                      {formatTimer(secondsUntilStart)}
                    </p>
                    <p className="text-xs text-muted m-0 mt-1 inline-flex items-center gap-1">
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      সার্ভার সময় অনুযায়ী নির্ধারিত সময়েই প্রশ্ন খুলবে
                    </p>
                  </div>
                  <div className="flex flex-col sm:items-end gap-2">
                    <button
                      type="button"
                      onClick={handleJoin}
                      disabled={joined}
                      className={`rounded-xl px-5 py-3 text-sm font-black transition cursor-pointer ${
                        joined
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200 cursor-default'
                          : 'bg-primary text-white hover:bg-primary-dark border-none'
                      }`}
                    >
                      {joined ? '✓ আপনি যুক্ত হয়েছেন' : 'অংশ নিতে যোগ দিন'}
                    </button>
                  </div>
                </div>

                {/* Reminder opt-in before start */}
                <div className="border-t border-line pt-4">
                  {reminded ? (
                    <p className="text-xs font-bold text-emerald-800 m-0 flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                      রিমাইন্ডার চালু আছে — পরীক্ষা শুরুর আগে নোটিফিকেশন পাবেন।
                    </p>
                  ) : session?.user?.email ? (
                    <button
                      type="button"
                      onClick={() => handleRemind()}
                      disabled={remindSubmitting}
                      className="inline-flex items-center gap-2 rounded-xl border border-primary bg-white px-4 py-2 text-xs font-bold text-primary hover:bg-primary-tint cursor-pointer"
                    >
                      <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                      {remindSubmitting ? 'সেভ হচ্ছে...' : 'শুরুর আগে রিমাইন্ডার নিন'}
                    </button>
                  ) : (
                    <form onSubmit={handleRemind} className="flex flex-col sm:flex-row gap-2 sm:items-center">
                      <input
                        type="email"
                        value={guestEmail}
                        onChange={(e) => setGuestEmail(e.target.value)}
                        placeholder="রিমাইন্ডার পেতে ইমেইল লিখুন"
                        className="rounded-xl border border-line bg-white px-3 py-2 text-xs text-ink flex-1 max-w-xs"
                      />
                      <button
                        type="submit"
                        disabled={remindSubmitting}
                        className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-primary bg-white px-4 py-2 text-xs font-bold text-primary hover:bg-primary-tint cursor-pointer"
                      >
                        <Bell className="w-3.5 h-3.5" aria-hidden="true" />
                        রিমাইন্ডার নিন
                      </button>
                      <Link
                        href="/login?callbackUrl=/live"
                        className="text-xs font-bold text-primary underline sm:ml-2"
                      >
                        অথবা লগইন করুন
                      </Link>
                    </form>
                  )}
                </div>
              </div>
            )}

            {/* PHASE: LIVE & NOT YET RUNNING OR SUBMITTED */}
            {phase === 'live' && !running && !result && (
              <div className="rounded-2xl border border-teal-200 bg-primary-tint p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <span className="inline-block rounded-full bg-emerald-700 text-white text-[11px] font-black px-2.5 py-0.5 mb-1">
                      এখন চলছে
                    </span>
                    <p className="text-sm font-bold text-ink m-0">
                      পরীক্ষার সময় শেষ হতে বাকি: <span className="text-primary font-black tabular-nums">{formatTimer(secondsRemaining)}</span>
                    </p>
                    <p className="text-xs text-muted m-0 mt-1">
                      প্রতি অ্যাকাউন্ট বা ডিভাইস থেকে একবারই অংশ নেওয়া যাবে। প্রশ্ন সবার জন্য ভিন্ন ক্রমে আসবে।
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleStart}
                    className="inline-flex items-center gap-2 rounded-xl bg-primary px-6 py-3 text-sm font-black text-white hover:bg-primary-dark border-none cursor-pointer"
                  >
                    <Play className="w-4 h-4" aria-hidden="true" />
                    পরীক্ষা শুরু করুন
                  </button>
                </div>
                {sessionStatus === 'unauthenticated' && (
                  <p className="text-[11px] text-muted m-0">
                    গেস্ট হিসেবে পরীক্ষা দিতে পারবেন। ফলাফল ও ভুলের খাতা স্থায়ীভাবে সংরক্ষণ করতে চাইলে{' '}
                    <Link href="/login?callbackUrl=/live" className="font-bold text-primary underline">
                      লগইন করুন
                    </Link>
                    ।
                  </p>
                )}
              </div>
            )}

            {/* PHASE: ENDED WITHOUT ATTEMPT */}
            {phase === 'ended' && !running && !result && (
              <div className="rounded-2xl border border-line bg-cream p-5 space-y-2">
                <p className="text-sm font-black text-ink m-0">এই লাইভ পরীক্ষার নির্ধারিত সময় শেষ হয়েছে</p>
                <p className="text-xs text-muted m-0">
                  নিচে মেরিট লিস্ট দেখতে পারেন অথবা পরবর্তী নির্ধারিত পরীক্ষায় অংশ নিতে পারেন।
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* ACTIVE EXAM RUNNER */}
      {running && questions.length > 0 && featured && (
        <div className="rounded-3xl border border-line bg-white p-5 sm:p-7 shadow-xs space-y-5">
          {/* Sticky-style top bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-primary" aria-hidden="true" />
              <span className="text-xs font-bold text-muted">বাকি সময়:</span>
              <span
                data-testid="live-timer"
                className={`text-lg font-black tabular-nums ${
                  secondsRemaining <= 60 ? 'text-danger' : 'text-primary'
                }`}
              >
                {formatTimer(secondsRemaining)}
              </span>
            </div>
            <div className="text-xs font-bold text-muted">
              উত্তর দিয়েছেন: {toBnDigits(answeredCount)} / {toBnDigits(questions.length)}
            </div>
          </div>

          {isLateJoin && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs font-semibold text-amber-900">
              পরীক্ষা নির্ধারিত সময়ে শুরু হওয়ায় আপনি দেরিতে যোগ দিয়েছেন — সবার মতোই নির্ধারিত শেষ সময়ে পরীক্ষা স্বয়ংক্রিয়ভাবে জমা হবে।
            </div>
          )}

          {/* Question Navigator */}
          <div className="flex flex-wrap gap-1.5" aria-label="প্রশ্ন নম্বর">
            {questions.map((q, idx) => {
              const isAnswered = Number.isInteger(answers[q.sourceId]) && answers[q.sourceId] >= 0;
              const isCurrent = idx === currentIdx;
              return (
                <button
                  key={q.sourceId}
                  type="button"
                  onClick={() => setCurrentIdx(idx)}
                  className={`min-w-[34px] h-8 px-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                    isCurrent
                      ? 'bg-ink text-white border-ink'
                      : isAnswered
                        ? 'bg-primary-tint text-primary border-teal-300'
                        : 'bg-cream text-muted border-line'
                  }`}
                >
                  {toBnDigits(idx + 1)}
                </button>
              );
            })}
          </div>

          {/* Current Question */}
          {(() => {
            const q = questions[currentIdx];
            if (!q) return null;
            const selected = answers[q.sourceId] ?? -1;
            return (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                  <span className="rounded-full bg-cream border border-line px-2.5 py-0.5 text-ink">
                    প্রশ্ন {toBnDigits(currentIdx + 1)} / {toBnDigits(questions.length)}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 border ${
                      q.sourceType === 'py'
                        ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        : 'bg-sky-50 text-sky-800 border-sky-200'
                    }`}
                  >
                    {q.sourceLabelBn}
                    {q.examTagBn ? ` · ${q.examTagBn}` : ''}
                  </span>
                  {q.topicLabelBn && (
                    <span className="text-muted">{q.topicLabelBn}</span>
                  )}
                </div>

                <h2 className="text-base sm:text-lg font-bold text-ink leading-relaxed m-0">
                  {q.question}
                </h2>

                <div className="space-y-2.5">
                  {q.options.map((opt, idx) => {
                    const active = selected === idx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() =>
                          setAnswers((prev) => ({
                            ...prev,
                            [q.sourceId]: prev[q.sourceId] === idx ? -1 : idx,
                          }))
                        }
                        className={`w-full text-left rounded-2xl border px-4 py-3 text-sm font-medium transition flex items-start gap-3 cursor-pointer ${
                          active
                            ? 'border-primary bg-primary-tint text-ink font-bold'
                            : 'border-line bg-white hover:bg-cream text-ink'
                        }`}
                      >
                        <span
                          className={`inline-flex w-6 h-6 shrink-0 items-center justify-center rounded-full text-xs font-black ${
                            active ? 'bg-primary text-white' : 'bg-cream text-muted border border-line'
                          }`}
                        >
                          {OPTION_LETTERS[idx] || toBnDigits(idx + 1)}
                        </span>
                        <span className="leading-relaxed">{opt}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })()}

          {/* Navigation + Submit */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-line">
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                disabled={currentIdx === 0}
                className="rounded-xl border border-line bg-cream px-4 py-2 text-xs font-bold text-ink disabled:opacity-40 cursor-pointer"
              >
                ← আগের প্রশ্ন
              </button>
              <button
                type="button"
                onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
                disabled={currentIdx >= questions.length - 1}
                className="rounded-xl border border-line bg-cream px-4 py-2 text-xs font-bold text-ink disabled:opacity-40 cursor-pointer"
              >
                পরের প্রশ্ন →
              </button>
            </div>
            <button
              type="button"
              onClick={() => void submitAnswers(false)}
              disabled={submitting}
              className="rounded-xl bg-primary px-6 py-2.5 text-sm font-black text-white hover:bg-primary-dark border-none cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'জমা হচ্ছে...' : 'পরীক্ষা জমা দিন'}
            </button>
          </div>
        </div>
      )}

      {/* RESULT & EXPLANATION */}
      {result && featured && (
        <div className="space-y-6">
          <div className="rounded-3xl border border-line bg-white p-5 sm:p-8 shadow-xs space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="inline-flex items-center gap-1.5 text-xs font-black text-primary bg-primary-tint border border-teal-200 px-3 py-1 rounded-full mb-2">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  আপনার ফলাফল
                </span>
                <h2 className="text-2xl sm:text-3xl font-black text-ink m-0">
                  প্রাপ্ত নম্বর: {toBnDigits(result.netScore)} / {toBnDigits(featured.questionCount)}
                </h2>
                <p className="text-xs text-muted m-0 mt-1">
                  ব্যবহৃত সময়: {formatTimer(result.timeSeconds)}
                  {merit?.privateRank ? (
                    <>
                      {' · '}
                      আপনার ব্যক্তিগত অবস্থান:{' '}
                      <strong className="text-ink">
                        {toBnDigits(merit.privateRank)} / {toBnDigits(merit.totalParticipants)} জন
                      </strong>
                    </>
                  ) : null}
                </p>
              </div>

              <ShareCardButton
                fileName={`owlprep-live-${featured.slug}.png`}
                label="ফলাফল শেয়ার করুন"
                card={{
                  kicker: `${featured.trackLabelBn} · আজকের পরীক্ষা`,
                  headline: `${toBnDigits(result.netScore)} / ${toBnDigits(featured.questionCount)} নম্বর`,
                  lines: [
                    `সঠিক ${toBnDigits(result.correct)}টি · ভুল ${toBnDigits(result.wrong)}টি`,
                    merit?.privateRank && merit?.totalParticipants
                      ? `অবস্থান: ${toBnDigits(merit.privateRank)} / ${toBnDigits(merit.totalParticipants)} জন`
                      : '',
                    `সময়: ${formatTimer(result.timeSeconds)}`,
                  ].filter(Boolean),
                }}
              />
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-2xl border border-line bg-cream p-3.5 text-center">
                <div className="text-xl font-black text-emerald-700">{toBnDigits(result.correct)}</div>
                <div className="text-xs font-bold text-muted">সঠিক</div>
              </div>
              <div className="rounded-2xl border border-line bg-cream p-3.5 text-center">
                <div className="text-xl font-black text-rose-700">{toBnDigits(result.wrong)}</div>
                <div className="text-xs font-bold text-muted">ভুল</div>
              </div>
              <div className="rounded-2xl border border-line bg-cream p-3.5 text-center">
                <div className="text-xl font-black text-ink">{toBnDigits(result.blank)}</div>
                <div className="text-xs font-bold text-muted">উত্তর দেননি</div>
              </div>
              <div className="rounded-2xl border border-line bg-cream p-3.5 text-center">
                <div className="text-xl font-black text-primary">
                  {merit?.privateRank ? `${toBnDigits(merit.privateRank)}` : '—'}
                </div>
                <div className="text-xs font-bold text-muted">ব্যক্তিগত র‍্যাংক</div>
              </div>
            </div>

            {/* Merit opt-in control (private rank by default) */}
            <div className="rounded-2xl border border-line bg-cream p-4 space-y-2.5">
              <p className="text-xs font-bold text-ink m-0">
                আপনার র‍্যাংক ডিফল্টভাবে শুধু আপনিই দেখতে পাবেন। চাইলে মেরিট লিস্টে নাম যুক্ত করতে পারেন:
              </p>
              {session?.user?.email ? (
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={optInName}
                    onChange={(e) => setOptInName(e.target.value)}
                    placeholder="মেরিট লিস্টে যে নাম দেখাতে চান"
                    maxLength={40}
                    className="rounded-xl border border-line bg-white px-3 py-2 text-xs text-ink flex-1 min-w-[200px]"
                  />
                  {result.meritOptIn ? (
                    <button
                      type="button"
                      onClick={() => void handleMeritOptIn(false)}
                      disabled={optingIn}
                      className="rounded-xl border border-line bg-white px-4 py-2 text-xs font-bold text-ink cursor-pointer"
                    >
                      নাম সরান
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void handleMeritOptIn(true)}
                      disabled={optingIn}
                      className="rounded-xl bg-primary px-4 py-2 text-xs font-black text-white border-none cursor-pointer"
                    >
                      {optingIn ? 'আপডেট হচ্ছে...' : 'মেরিট লিস্টে নাম দেখান'}
                    </button>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs text-muted">
                    মেরিট লিস্টে নাম দেখাতে ও ভুলগুলো প্রোফাইলে সংরক্ষণ করতে লগইন করুন।
                  </span>
                  <Link
                    href="/login?callbackUrl=/live"
                    className="rounded-xl bg-primary px-4 py-2 text-xs font-black text-white no-underline"
                  >
                    লগইন করুন →
                  </Link>
                </div>
              )}
            </div>
          </div>

          {/* Full Explanation Review */}
          <WeakTopicCards
            sessionItems={result.review.map((r) => ({
              topic: r.topicLabelBn || '',
              isCorrect: r.isCorrect,
            }))}
            exam={featured.examTrack}
            titleBn="এই পরীক্ষা থেকে আপনার দুর্বল টপিকের পরিকল্পনা"
          />

          <div className="rounded-3xl border border-line bg-white p-5 sm:p-8 shadow-xs space-y-4">
            <h3 className="text-lg font-black text-ink m-0">উত্তর ও ব্যাখ্যাসহ পর্যালোচনা</h3>
            <div className="space-y-4">
              {result.review.map((item) => (
                <div key={item.sourceId} className="rounded-2xl border border-line bg-cream/60 p-4 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-ink">প্রশ্ন {toBnDigits(item.index + 1)}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 border ${
                          item.sourceType === 'py'
                            ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                            : 'bg-sky-50 text-sky-800 border-sky-200'
                        }`}
                      >
                        {item.sourceLabelBn}
                        {item.examTagBn ? ` · ${item.examTagBn}` : ''}
                      </span>
                    </div>
                    {item.isCorrect === true ? (
                      <span className="inline-flex items-center gap-1 text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" /> সঠিক
                      </span>
                    ) : item.isCorrect === false ? (
                      <span className="inline-flex items-center gap-1 text-rose-700">
                        <XCircle className="w-3.5 h-3.5" aria-hidden="true" /> ভুল
                      </span>
                    ) : (
                      <span className="text-muted">উত্তর দেননি</span>
                    )}
                  </div>

                  <p className="text-sm font-bold text-ink m-0 leading-relaxed">{item.question}</p>

                  <div className="grid sm:grid-cols-2 gap-1.5 text-xs">
                    {item.options.map((opt, idx) => {
                      const isRight = idx === item.correctIndex;
                      const isChosen = idx === item.selectedIndex;
                      return (
                        <div
                          key={idx}
                          className={`rounded-xl border px-3 py-2 ${
                            isRight
                              ? 'border-emerald-300 bg-emerald-50 text-emerald-900 font-bold'
                              : isChosen
                                ? 'border-rose-300 bg-rose-50 text-rose-900 font-bold'
                                : 'border-line bg-white text-ink'
                          }`}
                        >
                          {OPTION_LETTERS[idx] || toBnDigits(idx + 1)}. {opt}
                        </div>
                      );
                    })}
                  </div>

                  {item.explanationBn && (
                    <p className="text-xs text-muted bg-white border border-line rounded-xl p-3 m-0 leading-relaxed">
                      <strong className="text-ink">ব্যাখ্যা:</strong> {item.explanationBn}
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* MERIT LIST (Opt-in only) */}
      {merit && (
        <div className="rounded-3xl border border-line bg-white p-5 sm:p-8 shadow-xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-lg font-black text-ink m-0 flex items-center gap-2">
              <Trophy className="w-5 h-5 text-primary" aria-hidden="true" />
              মেরিট লিস্ট (সম্মতিপ্রাপ্ত পরীক্ষার্থী)
            </h3>
            <span className="text-xs font-bold text-muted">
              মোট অংশগ্রহণকারী: {toBnDigits(merit.totalParticipants)} জন
            </span>
          </div>

          {merit.meritList.length === 0 ? (
            <p className="text-xs text-muted bg-cream border border-line rounded-xl p-4 m-0">
              এখনো কেউ মেরিট লিস্টে নিজের নাম প্রকাশ করেননি। অংশগ্রহণকারীরা নিজ নিজ ফলাফল ব্যক্তিগত রাখতে পারেন।
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="border-b border-line text-muted">
                    <th className="py-2 pr-3 font-bold">অবস্থান</th>
                    <th className="py-2 pr-3 font-bold">নাম</th>
                    <th className="py-2 pr-3 font-bold">নম্বর</th>
                    <th className="py-2 pr-3 font-bold">সঠিক/ভুল</th>
                    <th className="py-2 font-bold">সময়</th>
                  </tr>
                </thead>
                <tbody>
                  {merit.meritList.map((row) => (
                    <tr
                      key={`${row.rank}-${row.displayName}`}
                      className={`border-b border-line/60 ${row.isSelf ? 'bg-primary-tint/50 font-bold' : ''}`}
                    >
                      <td className="py-2.5 pr-3 font-black text-primary">#{toBnDigits(row.rank)}</td>
                      <td className="py-2.5 pr-3 text-ink">{row.displayName}</td>
                      <td className="py-2.5 pr-3 font-bold text-ink">{toBnDigits(row.netScore)}</td>
                      <td className="py-2.5 pr-3 text-muted">
                        {toBnDigits(row.correct)} / {toBnDigits(row.wrong)}
                      </td>
                      <td className="py-2.5 text-muted tabular-nums">{formatTimer(row.timeSeconds)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Upcoming / Recent Schedule */}
      {(upcoming.length > 0 || recent.length > 0) && (
        <div className="grid sm:grid-cols-2 gap-4">
          {upcoming.length > 0 && (
            <div className="rounded-3xl border border-line bg-white p-5 space-y-3">
              <h3 className="text-sm font-black text-ink m-0">আসন্ন পরীক্ষা</h3>
              <ul className="list-none p-0 m-0 space-y-2 text-xs">
                {upcoming.map((m) => (
                  <li key={m.id}>
                    <Link
                      href={`/live?mock=${encodeURIComponent(m.slug)}`}
                      className="flex items-center justify-between rounded-xl border border-line bg-cream px-3 py-2.5 no-underline text-ink hover:border-primary"
                    >
                      <span className="font-bold truncate pr-2">{m.title}</span>
                      <span className="text-primary font-black shrink-0">
                        {toBnDigits(m.scheduledTime)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {recent.length > 0 && (
            <div className="rounded-3xl border border-line bg-white p-5 space-y-3">
              <h3 className="text-sm font-black text-ink m-0">সাম্প্রতিক সমাপ্ত পরীক্ষা</h3>
              <ul className="list-none p-0 m-0 space-y-2 text-xs">
                {recent.map((m) => (
                  <li key={m.id}>
                    <Link
                      href={`/live?mock=${encodeURIComponent(m.slug)}`}
                      className="flex items-center justify-between rounded-xl border border-line bg-cream px-3 py-2.5 no-underline text-ink hover:border-primary"
                    >
                      <span className="font-bold truncate pr-2">{m.title}</span>
                      <span className="text-muted shrink-0">মেরিট দেখুন →</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
