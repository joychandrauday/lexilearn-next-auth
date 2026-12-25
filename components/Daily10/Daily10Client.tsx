'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { useSession } from 'next-auth/react';
import { Button, Input, Spin } from 'antd';
import { toast } from 'sonner';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CheckCircleFilled,
  ClockCircleOutlined,
  CloseCircleFilled,
  FireOutlined,
  ShareAltOutlined,
  TrophyOutlined,
} from '@ant-design/icons';
import { dhakaDateLabelFromStr, todayDhaka } from '../../lib/date-dhaka';
import { toBnDigits } from '../../lib/bn-digits';
import { trackGa4Event } from '../../lib/analytics/ga4';
import { getStoredDesiredExamId } from '../../lib/config/exams';
import WeakTopicCards from '../Plan/WeakTopicCards';

const LOCAL_KEY = (date: string) => `owl-daily10-${date}`;
const PROGRESS_KEY = (date: string) => `owl-daily10-progress-${date}`;
const OPTION_LETTERS = ['ক', 'খ', 'গ', 'ঘ', 'ঙ', 'চ'];

interface CheckFeedback {
  isCorrect: boolean;
  correctIndex: number;
  correctAnswer: string;
  explanation: string;
}

function mmss(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return toBnDigits(`${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`);
}

export default function Daily10Client() {
  const { data: session } = useSession();
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [checkResults, setCheckResults] = useState<Record<string, CheckFeedback>>({});
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [current, setCurrent] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState<any>(null);
  const [submitting, setSubmitting] = useState(false);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [displayName, setDisplayName] = useState('');
  const [savingName, setSavingName] = useState(false);
  const [stalled, setStalled] = useState(false);
  const [resumedBanner, setResumedBanner] = useState(false);
  const [reminderSaved, setReminderSaved] = useState(false);
  const [reminderTime, setReminderTime] = useState('20:00');
  const [reminderChannel, setReminderChannel] = useState<'email' | 'inApp'>('email');
  const [savingReminder, setSavingReminder] = useState(false);
  const [challengeToken, setChallengeToken] = useState('');
  const [incomingChallenge, setIncomingChallenge] = useState<any>(null);
  const [challengeComparison, setChallengeComparison] = useState<any>(null);
  const [shareChallengeUrl, setShareChallengeUrl] = useState('');
  const [creatingChallenge, setCreatingChallenge] = useState(false);
  const mergedRef = useRef(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      let urlToken = '';
      if (typeof window !== 'undefined') {
        urlToken = new URLSearchParams(window.location.search).get('challenge') || '';
      }
      let targetDate = '';
      let loadedChallenge: any = null;
      if (urlToken) {
        setChallengeToken(urlToken);
        const chRes = await axios
          .get(`/api/daily-10/challenge?token=${encodeURIComponent(urlToken)}`)
          .catch(() => null);
        if (chRes?.data?.success && chRes.data.challenge) {
          loadedChallenge = chRes.data.challenge;
          setIncomingChallenge(loadedChallenge);
          targetDate = loadedChallenge.date || '';
        }
      }

      const res = await axios.get(
        targetDate ? `/api/daily-10?date=${encodeURIComponent(targetDate)}` : '/api/daily-10'
      );
      setData(res.data);
      setReminderSaved(Boolean(res.data.reminderEnabled));
      if (res.data.hasAttempt) {
        setResult({
          ...res.data.attempt,
          review: res.data.review,
          streak: res.data.streak,
          alreadyAttempted: true,
          saved: true,
        });
        setDisplayName(res.data.attempt?.displayName || '');
        if (urlToken && loadedChallenge) {
          axios
            .patch('/api/daily-10/challenge', { token: urlToken })
            .then((cRes) => {
              if (cRes.data?.success && cRes.data.comparison) {
                setChallengeComparison(cRes.data.comparison);
              }
            })
            .catch(() => {});
        }
        try {
          localStorage.removeItem(PROGRESS_KEY(res.data.date));
        } catch {
          /* ignore */
        }
      } else if (res.data?.questions?.length > 0) {
        // Restore saved progress (DB draft for logged-in, localStorage for guest/both)
        let restoredAnswers: Record<string, number> | null = null;
        let restoredCurrent = 0;
        let restoredElapsed = 0;
        let restoredChecks: Record<string, CheckFeedback> = {};

        try {
          const raw = localStorage.getItem(PROGRESS_KEY(res.data.date));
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

        const dbDraft = res.data.draftProgress;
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
          setCurrent(Math.min(res.data.questions.length - 1, Math.max(0, restoredCurrent)));
          setElapsed(restoredElapsed);
          if (Object.keys(restoredChecks).length > 0) {
            setCheckResults(restoredChecks);
          }
          setResumedBanner(true);
        }

        const startKey = `owl_d10_start_${res.data.date}`;
        let started = false;
        try {
          started = Boolean(sessionStorage.getItem(startKey));
          sessionStorage.setItem(startKey, '1');
        } catch {
          /* ignore */
        }
        if (!started) {
          trackGa4Event('daily10_start', { date: res.data.date, total: res.data.questions.length });
        }
      }
    } catch {
      toast.error('আজকের সেট লোড করা যায়নি');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  // If loading stalls, offer a retry instead of an endless spinner.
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
      axios
        .post('/api/daily-10/attempt', {
          date: data.date,
          answers: local.answers || [],
          timeSeconds: local.timeSeconds || 0,
        })
        .then((res) => {
          if (res.data?.success) {
            setResult(res.data);
            localStorage.removeItem(LOCAL_KEY(data.date));
            toast.success('গেস্ট হিসেবে দেওয়া উত্তর তোমার অ্যাকাউন্টে সেভ হয়েছে');
          }
        })
        .catch(() => {
          mergedRef.current = false;
        });
    } catch {
      mergedRef.current = false;
    }
  }, [session, data, result]);

  const loadLeaderboard = useCallback(async (date: string) => {
    try {
      const res = await axios.get(`/api/daily-10/leaderboard?date=${date}`);
      setLeaderboard(res.data.entries || []);
    } catch {
      // leaderboard is non-critical
    }
  }, []);

  useEffect(() => {
    if (result && data?.date) loadLeaderboard(data.date);
  }, [result, data, loadLeaderboard]);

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
        void axios
          .post('/api/daily-10/attempt', {
            action: 'save_progress',
            date: data.date,
            answers: nextAnswers,
            current: nextCurrent,
            timeSeconds: elapsed,
          })
          .catch(() => {});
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
      const res = await axios.post('/api/daily-10/check', {
        date: data.date,
        sourceId,
        selectedIndex: optionIdx,
      });
      if (res.data?.success) {
        const fb: CheckFeedback = {
          isCorrect: Boolean(res.data.isCorrect),
          correctIndex: Number(res.data.correctIndex),
          correctAnswer: String(res.data.correctAnswer || ''),
          explanation: String(res.data.explanation || ''),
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
      const res = await axios.post('/api/daily-10/attempt', payload);
      setResult(res.data);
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
        const desiredExam = getStoredDesiredExamId();
        trackGa4Event('daily10_complete', {
          date: data.date,
          score: res.data?.score ?? 0,
          total: res.data?.total ?? total,
          ...(desiredExam ? { exam: desiredExam } : {}),
          time_seconds: elapsed,
        });
        if (res.data?.saved && !res.data?.alreadyAttempted && typeof res.data?.streak === 'number' && res.data.streak > 0) {
          trackGa4Event('streak_extend', {
            streak: res.data.streak,
            source: 'daily10',
          });
        }
      }
      if (!res.data.saved) {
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
          const chPatch = await axios.patch('/api/daily-10/challenge', {
            token: challengeToken,
            score: res.data?.score ?? 0,
            total: res.data?.total ?? total,
            timeSeconds: elapsed,
            name: displayName.trim() || session?.user?.name || 'আপনি',
          });
          if (chPatch.data?.success && chPatch.data.comparison) {
            setChallengeComparison(chPatch.data.comparison);
            trackGa4Event('challenge_accept', {
              token: challengeToken,
              date: data.date,
              score: res.data?.score ?? 0,
            });
          }
        } catch {
          /* challenge comparison non-blocking */
        }
      }
    } catch {
      toast.error('সাবমিট করা যায়নি, আবার চেষ্টা করো');
    } finally {
      setSubmitting(false);
    }
  };

  const createChallengeLink = async () => {
    if (!data?.date || !result || creatingChallenge) return;
    setCreatingChallenge(true);
    try {
      const res = await axios.post('/api/daily-10/challenge', {
        date: data.date,
        score: result.score,
        total: result.total,
        timeSeconds: result.timeSeconds || elapsed,
        displayName: displayName.trim() || session?.user?.name || '',
      });
      if (res.data?.success && res.data.shareUrl) {
        setShareChallengeUrl(res.data.shareUrl);
        trackGa4Event('challenge_create', { date: data.date, score: result.score });
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(res.data.shareUrl).catch(() => {});
          toast.success('চ্যালেঞ্জ লিংক কপি হয়েছে! বন্ধুকে পাঠিয়ে দিন।');
        } else {
          toast.success('চ্যালেঞ্জ লিংক তৈরি হয়েছে!');
        }
      }
    } catch {
      toast.error('চ্যালেঞ্জ লিংক তৈরি করা যায়নি');
    } finally {
      setCreatingChallenge(false);
    }
  };

  const saveName = async () => {
    setSavingName(true);
    try {
      await axios.post('/api/daily-10/attempt', {
        action: 'opt-in',
        date: data.date,
        displayName,
      });
      toast.success(displayName.trim() ? 'নাম লিডারবোর্ডে দেখানো হবে' : 'লিডারবোর্ড থেকে নাম সরানো হয়েছে');
      loadLeaderboard(data.date);
    } catch {
      toast.error('নাম সেভ করা যায়নি');
    } finally {
      setSavingName(false);
    }
  };

  const share = () => {
    const label = data?.date ? dhakaDateLabelFromStr(data.date) : '';
    const text = `আজকের ১০ · ${label}
━━━━━━━━━━━━━━
স্কোর: ${toBnDigits(result?.score ?? 0)}/${toBnDigits(result?.total ?? 10)}
সময়: ${mmss(result?.timeSeconds ?? 0)}
━━━━━━━━━━━━━━
আপনিও আজকের ১০ দিন:
https://growwithowl.com/daily-10
#OwlPrep #BCS #ব্যাংক_জব`;
    navigator.clipboard.writeText(text);
    toast.success('কপি হয়েছে! ফেসবুকে পেস্ট করুন');
  };

  const saveReminderOptIn = async () => {
    if (savingReminder) return;
    setSavingReminder(true);
    try {
      const res = await axios.post('/api/onboarding', {
        action: 'save_reminders',
        enabled: true,
        timeDhaka: reminderTime,
        channels: {
          email: reminderChannel === 'email',
          inApp: reminderChannel === 'inApp',
          telegram: false,
        },
      });
      if (res.data?.success) {
        setReminderSaved(true);
        trackGa4Event('reminder_optin', {
          source: 'daily10_complete',
          time_dhaka: reminderTime,
        });
        toast.success('দৈনিক রিমাইন্ডার চালু হয়েছে!');
      }
    } catch {
      toast.error('রিমাইন্ডার সেভ করা যায়নি');
    } finally {
      setSavingReminder(false);
    }
  };

  // ---------------------------------------------------------------- loading
  if (loading) {
    // The header shell mirrors the loaded header's exact geometry (including
    // stopwatch + progress bar) so the H1 paints immediately during SSR with
    // zero layout shift when the question payload arrives.
    return (
      <div className="min-h-screen bg-[#FAF8F3] pb-20">
        <section className="bg-[#FFF9EE] border-b border-[#C5A880]/50 text-[#1A2E2A] pt-8 pb-14 px-4">
          <div className="max-w-2xl mx-auto space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[11px] font-bold text-[#0B5A54] m-0">{dhakaDateLabelFromStr(todayDhaka())}</p>
                <h1 className="text-2xl sm:text-3xl font-black text-[#1A2E2A] m-0">আজকের ১০</h1>
                <h2 className="sr-only">প্রতিদিনের ১০টি যাচাই করা প্রশ্ন</h2>
                <p className="text-[#1A2E2A]/75 text-xs m-0">
                  সবার জন্য একই ১০টা প্রশ্ন · প্রস্তুতি লোড হচ্ছে…
                </p>
              </div>
              <div className="text-right" aria-hidden="true">
                <span className="text-2xl font-black text-[#0B5A54] flex items-center gap-1.5">
                  <ClockCircleOutlined className="text-base" /> ০০:০০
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
            <Spin size="large" tip="আজকের ১০ তৈরি হচ্ছে..." />
            {stalled ? (
              <>
                <p className="text-xs text-gray-500 m-0">লোড হতে সময় লাগছে…</p>
                <Button
                  onClick={() => {
                    setStalled(false);
                    load();
                  }}
                  className="rounded-xl font-bold"
                >
                  আবার চেষ্টা করো
                </Button>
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
        <Button onClick={load} className="rounded-xl font-bold">
          আবার চেষ্টা
        </Button>
      </div>
    );
  }

  const dateLabel = dhakaDateLabelFromStr(data.date);
  const isToday = data.date === todayDhaka();

  // ---------------------------------------------------------------- result
  if (result) {
    const review: any[] = result.review || [];
    return (
      <div className="min-h-screen bg-[#FAF8F3] pb-20">
        <section className="bg-[#FFF9EE] border-b border-[#C5A880]/50 text-[#1A2E2A] pt-8 pb-16 px-4">
          <div className="max-w-2xl mx-auto space-y-2">
            <p className="text-[11px] font-bold text-[#0B5A54] m-0">{dateLabel}</p>
            <h1 className="text-2xl sm:text-3xl font-black text-[#1A2E2A] m-0">আজকের ১০ — ফলাফল</h1>
            <p className="text-[#1A2E2A]/75 text-xs m-0">{data.theme}</p>
          </div>
        </section>

        <div className="max-w-2xl mx-auto px-4 -mt-10 space-y-4">
          {/* score card */}
          <div className="bg-white rounded-3xl border border-emerald-200 shadow-xl p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700 flex items-center gap-1">
                  <TrophyOutlined /> আজকের স্কোর
                </span>
                <p className="text-4xl font-black text-gray-900 m-0 mt-1">
                  {toBnDigits(result.score)}
                  <span className="text-lg text-gray-400">/{toBnDigits(result.total)}</span>
                </p>
                <p className="text-[11px] text-gray-500 m-0 mt-1 flex items-center gap-2">
                  <span className="flex items-center gap-1">
                    <ClockCircleOutlined /> {mmss(result.timeSeconds || 0)}
                  </span>
                  {result.streak !== null && result.streak !== undefined ? (
                    <span className="flex items-center gap-1 text-amber-700 font-bold">
                      <FireOutlined /> স্ট্রিক: {toBnDigits(result.streak)} দিন
                    </span>
                  ) : null}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  icon={<ShareAltOutlined />}
                  onClick={share}
                  className="rounded-xl font-bold border-none bg-amber-400 hover:bg-amber-300 text-slate-900"
                >
                  স্কোর শেয়ার
                </Button>
                <Button
                  loading={creatingChallenge}
                  onClick={createChallengeLink}
                  className="rounded-xl font-bold bg-[#0B5A54] text-white border-none hover:!bg-[#0F766E]"
                >
                  বন্ধুকে চ্যালেঞ্জ পাঠান
                </Button>
              </div>
            </div>

            {shareChallengeUrl && (
              <div className="mt-3 rounded-xl border border-teal-200 bg-teal-50/70 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold text-[#0B5A54] break-all">{shareChallengeUrl}</span>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(shareChallengeUrl);
                    toast.success('লিংক কপি হয়েছে!');
                  }}
                  className="rounded-lg bg-[#0B5A54] px-3 py-1 text-[11px] font-black text-white border-none cursor-pointer"
                >
                  কপি করুন
                </button>
              </div>
            )}

            {challengeComparison && (
              <div className="mt-4 rounded-2xl border border-amber-200 bg-[#FFF9EE] p-4 space-y-2">
                <p className="text-xs font-black text-[#1A2E2A] m-0">
                  বন্ধুর সাথে স্কোর তুলনা ({toBnDigits(challengeComparison.creator.total)} প্রশ্নের একই সেট)
                </p>
                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-xl bg-white border border-[#C5A880]/50 p-3">
                    <span className="text-[11px] font-bold text-slate-500 block">
                      {challengeComparison.creator.name}
                    </span>
                    <span className="text-lg font-black text-[#1A2E2A]">
                      {toBnDigits(challengeComparison.creator.score)}/{toBnDigits(challengeComparison.creator.total)}
                    </span>
                    <span className="text-[11px] text-slate-500 block">
                      সময়: {mmss(challengeComparison.creator.timeSeconds || 0)}
                      {challengeComparison.creator.streak > 0
                        ? ` · স্ট্রিক ${toBnDigits(challengeComparison.creator.streak)} দিন`
                        : ''}
                    </span>
                  </div>
                  <div className="rounded-xl bg-white border border-[#0B5A54]/40 p-3">
                    <span className="text-[11px] font-bold text-[#0B5A54] block">
                      {challengeComparison.challenger.name}
                    </span>
                    <span className="text-lg font-black text-[#0B5A54]">
                      {toBnDigits(challengeComparison.challenger.score)}/{toBnDigits(challengeComparison.challenger.total)}
                    </span>
                    <span className="text-[11px] text-slate-500 block">
                      সময়: {mmss(challengeComparison.challenger.timeSeconds || 0)}
                      {challengeComparison.challenger.streak > 0
                        ? ` · স্ট্রিক ${toBnDigits(challengeComparison.challenger.streak)} দিন`
                        : ''}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {result.alreadyAttempted ? (
              <p className="text-[11px] text-[#1A2E2A] bg-[#FFF9EE] border border-[#C5A880]/60 rounded-xl px-3 py-2 mt-3 mb-0">
                আজকের উত্তর আপনি একবারই দিতে পেরেছেন — এটি সেই ফলাফলের রিভিউ।
              </p>
            ) : null}

            {!result.saved ? (
              <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2 mt-3 mb-0">
                গেস্ট হিসেবে দিচ্ছেন — লগইন করলে আপনার স্কোর আর স্ট্রিক সেভ থাকবে।{' '}
                <Link href="/login" className="font-black text-emerald-800 underline">
                  রেজিস্ট্রেশন করুন
                </Link>
              </p>
            ) : null}
          </div>

          {/* Weak-topic next step after test */}
          {(() => {
            const wrongItems = review.filter((r) => !r.isCorrect);
            if (wrongItems.length === 0) return null;
            const topicCounts = new Map<string, number>();
            for (const w of wrongItems) {
              const t = String(w.topic || w.subject || 'সাধারণ প্রস্তুতি');
              topicCounts.set(t, (topicCounts.get(t) || 0) + 1);
            }
            const weakest = Array.from(topicCounts.entries()).sort((a, b) => b[1] - a[1])[0];
            if (!weakest) return null;
            return (
              <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-black text-amber-950 m-0">
                    পরবর্তী করণীয়: {weakest[0]}
                  </p>
                  <p className="text-[11px] text-amber-900 m-0 mt-0.5">
                    এই সেটে ভুল হওয়া {toBnDigits(wrongItems.length)}টি প্রশ্ন আপনার ভুলের খাতায় যুক্ত হয়েছে।
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Link
                    href="/prepare"
                    className="rounded-xl bg-[#0B5A54] px-3 py-1.5 text-xs font-bold text-white no-underline hover:bg-[#0F766E]"
                  >
                    সংক্ষিপ্ত নোট পড়ুন →
                  </Link>
                  <Link
                    href="/mock-test"
                    className="rounded-xl border border-[#0B5A54] bg-white px-3 py-1.5 text-xs font-bold text-[#0B5A54] no-underline"
                  >
                    মক টেস্ট দিন
                  </Link>
                  <Link
                    href="/mistakes"
                    className="rounded-xl border border-amber-300 bg-white px-3 py-1.5 text-xs font-bold text-amber-900 no-underline"
                  >
                    ভুলের খাতা
                  </Link>
                </div>
              </div>
            );
          })()}

          <WeakTopicCards
            sessionItems={review.map((r: any) => ({
              topicCanonical: r.topicCanonical || r.topicLabelBn || '',
              subjectCanonical: r.subjectCanonical || '',
              isCorrect: Boolean(r.isCorrect),
            }))}
            exam={getStoredDesiredExamId() || 'bcs'}
            titleBn="আজকের ১০ থেকে আপনার দুর্বল টপিকের পরিকল্পনা"
          />

          {/* Inline reminder opt-in if not set */}
          {result.saved && !reminderSaved ? (
            <div className="bg-white rounded-2xl border border-[#C5A880]/60 p-4 space-y-2.5">
              <p className="text-xs font-black text-gray-900 m-0">
                প্রতিদিন একই সময়ে Daily-10 রিমাইন্ডার চান?
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={reminderTime}
                  onChange={(e) => setReminderTime(e.target.value)}
                  aria-label="রিমাইন্ডার সময়"
                  className="min-h-[36px] rounded-lg border border-gray-200 px-2.5 text-xs font-bold text-gray-800 bg-gray-50"
                >
                  <option value="08:00">সকাল ৮:০০</option>
                  <option value="18:00">সন্ধ্যা ৬:০০</option>
                  <option value="20:00">রাত ৮:০০</option>
                  <option value="22:00">রাত ১০:০০</option>
                </select>
                <select
                  value={reminderChannel}
                  onChange={(e) => setReminderChannel(e.target.value as 'email' | 'inApp')}
                  aria-label="রিমাইন্ডার মাধ্যম"
                  className="min-h-[36px] rounded-lg border border-gray-200 px-2.5 text-xs font-bold text-gray-800 bg-gray-50"
                >
                  <option value="email">ইমেইল</option>
                  <option value="inApp">ইন-অ্যাপ</option>
                </select>
                <Button
                  size="small"
                  type="primary"
                  loading={savingReminder}
                  onClick={saveReminderOptIn}
                  className="bg-[#0B5A54] hover:!bg-[#0F766E] rounded-lg font-bold border-none"
                >
                  রিমাইন্ডার চালু করুন
                </Button>
              </div>
            </div>
          ) : null}

          {/* leaderboard opt-in */}
          {result.saved ? (
            <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2">
              <p className="text-xs font-black text-gray-900 m-0 flex items-center gap-1.5">
                <TrophyOutlined className="text-amber-500" /> লিডারবোর্ডে নাম দেখাতে চাও?
              </p>
              <p className="text-[10px] text-gray-500 m-0">
                নাম না দিলে তোমার ইমেইল মাস্ক করা থাকবে (j***@gmail.com)। ফাঁকা রাখলে নাম সরবে।
              </p>
              <div className="flex gap-2">
                <Input
                  size="small"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={40}
                  placeholder="তোমার নাম (ঐচ্ছিক)"
                  className="rounded-lg"
                />
                <Button size="small" loading={savingName} onClick={saveName} className="rounded-lg font-bold">
                  সেভ
                </Button>
              </div>
            </div>
          ) : null}

          {/* review */}
          <section className="space-y-3">
            <h2 className="text-sm font-black text-gray-900 m-0">উত্তর মিলিয়ে দেখো</h2>
            {review.map((r) => (
              <article key={r.sourceId} className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="w-6 h-6 rounded-lg bg-[#0B5A54] text-[#FFF9EE] flex items-center justify-center font-bold text-[11px]">
                    {toBnDigits(r.index + 1)}
                  </span>
                  {r.isCorrect ? (
                    <span className="text-[10px] font-black text-emerald-700 bg-emerald-50 rounded-full px-2 py-0.5 flex items-center gap-1">
                      <CheckCircleFilled /> ঠিক
                    </span>
                  ) : (
                    <span className="text-[10px] font-black text-rose-700 bg-rose-50 rounded-full px-2 py-0.5 flex items-center gap-1">
                      <CloseCircleFilled /> ভুল
                    </span>
                  )}
                  {r.topicLabelBn ? (
                    <span className="text-[10px] text-slate-500 font-bold">{r.topicLabelBn}</span>
                  ) : null}
                </div>
                <p className="text-xs sm:text-sm font-bold text-gray-900 m-0 leading-relaxed">{r.question}</p>
                <ul className="list-none p-0 m-0 space-y-1">
                  {(r.options || []).map((opt: string, i: number) => {
                    const isCorrect = i === r.correctIndex;
                    const isMine = i === r.selectedIndex;
                    const style = isCorrect
                      ? 'border-emerald-400 bg-emerald-50 text-emerald-950 font-bold'
                      : isMine
                        ? 'border-rose-300 bg-rose-50 text-rose-950'
                        : 'border-gray-100 bg-gray-50 text-gray-500';
                    return (
                      <li key={i} className={`text-[11px] border rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 ${style}`}>
                        <span>
                          <b>{OPTION_LETTERS[i] || toBnDigits(i + 1)}.</b> {opt}
                        </span>
                        {isCorrect ? <CheckCircleFilled className="text-emerald-600" /> : null}
                        {isMine && !isCorrect ? <CloseCircleFilled className="text-rose-600" /> : null}
                      </li>
                    );
                  })}
                </ul>
                {r.examTags?.length ? (
                  <p className="text-[9px] text-gray-400 m-0">এসেছিল: {r.examTags.join(' · ')}</p>
                ) : null}
              </article>
            ))}
          </section>

          {/* leaderboard */}
          <section className="bg-white rounded-2xl border border-gray-200 p-4">
            <h2 className="text-sm font-black text-gray-900 m-0 mb-2 flex items-center gap-1.5">
              <TrophyOutlined className="text-amber-500" /> আজকের লিডারবোর্ড (টপ ২০)
            </h2>
            {leaderboard.length === 0 ? (
              <p className="text-[11px] text-gray-500 m-0">এখনো কেউ আজকের ১০ শেষ করেনি — প্রথম হও!</p>
            ) : (
              <ol className="list-none p-0 m-0 space-y-1">
                {leaderboard.map((e) => (
                  <li key={e.rank} className="flex items-center justify-between text-[11px] bg-gray-50 rounded-lg px-2.5 py-1.5">
                    <span className="flex items-center gap-2 min-w-0">
                      <span className={`w-5 h-5 rounded-full flex items-center justify-center font-black text-[10px] ${e.rank === 1 ? 'bg-amber-400 text-slate-900' : 'bg-white border border-gray-200 text-gray-600'}`}>
                        {toBnDigits(e.rank)}
                      </span>
                      <span className="font-bold text-gray-800 truncate">{e.name}</span>
                    </span>
                    <span className="font-black text-emerald-800 shrink-0">
                      {toBnDigits(e.score)}/{toBnDigits(e.total)} · {mmss(e.timeSeconds)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <div className="flex items-center justify-between gap-3 pb-4">
            <Link href="/today" className="text-xs font-bold text-emerald-800 hover:underline">
              আজকের দিন দেখো
            </Link>
            <Link href="/daily-10" className="text-xs font-bold text-gray-500 hover:underline">
              পেজ রিফ্রেশ
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ---------------------------------------------------------------- quiz
  if (!question) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-16 text-center">
        <p className="text-sm font-black text-gray-800 m-0">আজকের প্রশ্ন এখনো তৈরি হয়নি</p>
        <p className="text-xs text-gray-500 mt-1 mb-0">একটু পরে আবার দেখো।</p>
      </div>
    );
  }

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
              <span className="text-2xl font-black text-[#0B5A54] flex items-center gap-1.5">
                <ClockCircleOutlined className="text-base" /> {mmss(elapsed)}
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
              🏆 {incomingChallenge.creatorName} আপনাকে এই সেটে চ্যালেঞ্জ করেছেন (তাঁর স্কোর:{' '}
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
                <FireOutlined /> রিপিট: {toBnDigits(question.repeatCount)} বার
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
                  {isCorrectOpt && <CheckCircleFilled className="text-emerald-600 shrink-0" />}
                  {isWrongMine && <CloseCircleFilled className="text-rose-600 shrink-0" />}
                </button>
              );
            })}
          </div>

          {/* Instant explanation feedback */}
          {checkingId === question.sourceId && (
            <p className="text-xs text-slate-500 m-0 pt-1">উত্তর ও ব্যাখ্যা লোড হচ্ছে…</p>
          )}
          {checkResults[question.sourceId] && (
            <div
              className={`rounded-xl border p-3 text-xs space-y-1 ${
                checkResults[question.sourceId].isCorrect
                  ? 'bg-emerald-50/70 border-emerald-200 text-emerald-950'
                  : 'bg-rose-50/70 border-rose-200 text-rose-950'
              }`}
            >
              <p className="font-black m-0">
                {checkResults[question.sourceId].isCorrect ? 'সঠিক উত্তর!' : 'ভুল উত্তর'} — সঠিক:{' '}
                {checkResults[question.sourceId].correctAnswer}
              </p>
              {checkResults[question.sourceId].explanation ? (
                <p className="m-0 text-slate-700 leading-relaxed">
                  <span className="font-bold">ব্যাখ্যা: </span>
                  {checkResults[question.sourceId].explanation}
                </p>
              ) : null}
            </div>
          )}
        </article>

        <div className="flex items-center justify-between gap-3">
          <Button
            disabled={current === 0}
            icon={<ArrowLeftOutlined />}
            onClick={() => goToQuestion(current - 1)}
            className="rounded-xl font-bold"
          >
            আগের
          </Button>

          {current === total - 1 ? (
            <Button
              type="primary"
              loading={submitting}
              onClick={submit}
              icon={<TrophyOutlined />}
              className="bg-emerald-700 hover:!bg-emerald-600 rounded-xl font-black border-none"
            >
              ফলাফল দেখুন
            </Button>
          ) : (
            <Button
              type="primary"
              onClick={() => goToQuestion(current + 1)}
              className="bg-emerald-700 hover:!bg-emerald-600 rounded-xl font-black border-none"
            >
              পরের প্রশ্ন <ArrowRightOutlined />
            </Button>
          )}
        </div>

        {/* quick jump */}
        <div className="flex flex-wrap gap-1.5 pb-4">
          {questions.map((q, i) => {
            const answered = answers[q.sourceId] !== undefined;
            return (
              <button
                key={q.sourceId}
                onClick={() => goToQuestion(i)}
                aria-label={`প্রশ্ন ${i + 1}`}
                className={`w-7 h-7 rounded-lg text-[10px] font-black border transition-all ${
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
