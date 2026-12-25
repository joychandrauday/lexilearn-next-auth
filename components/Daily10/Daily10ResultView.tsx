'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  CheckCircle2,
  Clock,
  Flame,
  Share2,
  Trophy,
  XCircle,
} from 'lucide-react';
import { dhakaDateLabelFromStr } from '../../lib/date-dhaka';
import { toBnDigits } from '../../lib/bn-digits';
import { trackGa4Event } from '../../lib/analytics/ga4';
import { getStoredDesiredExamId } from '../../lib/config/exams';

const WeakTopicCards = dynamic(() => import('../Plan/WeakTopicCards'), { ssr: false });

const OPTION_LETTERS = ['ক', 'খ', 'গ', 'ঘ', 'ঙ', 'চ'];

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

interface Daily10ResultViewProps {
  data: { date: string; theme: string };
  result: any;
  elapsed: number;
  sessionUserName?: string | null;
  initialDisplayName?: string;
  initialReminderSaved?: boolean;
  challengeComparison: any;
}

export default function Daily10ResultView({
  data,
  result,
  elapsed,
  sessionUserName,
  initialDisplayName = '',
  initialReminderSaved = false,
  challengeComparison,
}: Daily10ResultViewProps) {
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [displayName, setDisplayName] = useState(initialDisplayName);
  const [savingName, setSavingName] = useState(false);
  const [reminderSaved, setReminderSaved] = useState(initialReminderSaved);
  const [reminderTime, setReminderTime] = useState('20:00');
  const [reminderChannel, setReminderChannel] = useState<'email' | 'inApp'>('email');
  const [savingReminder, setSavingReminder] = useState(false);
  const [shareChallengeUrl, setShareChallengeUrl] = useState('');
  const [creatingChallenge, setCreatingChallenge] = useState(false);

  const loadLeaderboard = useCallback(async (date: string) => {
    try {
      const res = await fetch(`/api/daily-10/leaderboard?date=${encodeURIComponent(date)}`);
      if (!res.ok) return;
      const json = await res.json();
      setLeaderboard(json.entries || []);
    } catch {
      // leaderboard is non-critical
    }
  }, []);

  useEffect(() => {
    if (data?.date) {
      void loadLeaderboard(data.date);
    }
  }, [data?.date, loadLeaderboard]);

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
    navigator.clipboard?.writeText(text);
    void notify('success', 'কপি হয়েছে! ফেসবুকে পেস্ট করুন');
  };

  const createChallengeLink = async () => {
    if (!data?.date || !result || creatingChallenge) return;
    setCreatingChallenge(true);
    try {
      const res = await fetch('/api/daily-10/challenge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          date: data.date,
          score: result.score,
          total: result.total,
          timeSeconds: result.timeSeconds || elapsed,
          displayName: displayName.trim() || sessionUserName || '',
        }),
      });
      const json = await res.json();
      if (json?.success && json.shareUrl) {
        setShareChallengeUrl(json.shareUrl);
        trackGa4Event('challenge_create', { date: data.date, score: result.score });
        if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(json.shareUrl).catch(() => {});
          void notify('success', 'চ্যালেঞ্জ লিংক কপি হয়েছে! বন্ধুকে পাঠিয়ে দিন।');
        } else {
          void notify('success', 'চ্যালেঞ্জ লিংক তৈরি হয়েছে!');
        }
      }
    } catch {
      void notify('error', 'চ্যালেঞ্জ লিংক তৈরি করা যায়নি');
    } finally {
      setCreatingChallenge(false);
    }
  };

  const saveName = async () => {
    setSavingName(true);
    try {
      const res = await fetch('/api/daily-10/attempt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'opt-in',
          date: data.date,
          displayName,
        }),
      });
      if (!res.ok) throw new Error('Failed');
      void notify(
        'success',
        displayName.trim() ? 'নাম লিডারবোর্ডে দেখানো হবে' : 'লিডারবোর্ড থেকে নাম সরানো হয়েছে'
      );
      void loadLeaderboard(data.date);
    } catch {
      void notify('error', 'নাম সেভ করা যায়নি');
    } finally {
      setSavingName(false);
    }
  };

  const saveReminderOptIn = async () => {
    if (savingReminder) return;
    setSavingReminder(true);
    try {
      const res = await fetch('/api/onboarding', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'save_reminders',
          enabled: true,
          timeDhaka: reminderTime,
          channels: {
            email: reminderChannel === 'email',
            inApp: reminderChannel === 'inApp',
            telegram: false,
          },
        }),
      });
      const json = await res.json();
      if (json?.success) {
        setReminderSaved(true);
        trackGa4Event('reminder_optin', {
          source: 'daily10_complete',
          time_dhaka: reminderTime,
        });
        void notify('success', 'দৈনিক রিমাইন্ডার চালু হয়েছে!');
      }
    } catch {
      void notify('error', 'রিমাইন্ডার সেভ করা যায়নি');
    } finally {
      setSavingReminder(false);
    }
  };

  const dateLabel = dhakaDateLabelFromStr(data.date);
  const review: any[] = result.review || [];
  const wrongItems = review.filter((r) => !r.isCorrect);
  let weakestTopic: [string, number] | undefined;
  if (wrongItems.length > 0) {
    const topicCounts = new Map<string, number>();
    for (const w of wrongItems) {
      const t = String(w.topic || w.subject || 'সাধারণ প্রস্তুতি');
      topicCounts.set(t, (topicCounts.get(t) || 0) + 1);
    }
    weakestTopic = Array.from(topicCounts.entries()).sort((a, b) => b[1] - a[1])[0];
  }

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
                <Trophy className="w-3.5 h-3.5" aria-hidden="true" /> আজকের স্কোর
              </span>
              <p className="text-4xl font-black text-gray-900 m-0 mt-1">
                {toBnDigits(result.score)}
                <span className="text-lg text-gray-400">/{toBnDigits(result.total)}</span>
              </p>
              <p className="text-[11px] text-gray-500 m-0 mt-1 flex items-center gap-2">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {mmss(result.timeSeconds || 0)}
                </span>
                {result.streak !== null && result.streak !== undefined ? (
                  <span className="flex items-center gap-1 text-amber-700 font-bold">
                    <Flame className="w-3.5 h-3.5" aria-hidden="true" /> স্ট্রিক: {toBnDigits(result.streak)} দিন
                  </span>
                ) : null}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={share}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs border-none bg-amber-400 hover:bg-amber-300 text-slate-900 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5" aria-hidden="true" />
                স্কোর শেয়ার
              </button>
              <button
                type="button"
                disabled={creatingChallenge}
                onClick={createChallengeLink}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-bold text-xs bg-[#0B5A54] text-white border-none hover:bg-[#0F766E] cursor-pointer disabled:opacity-60"
              >
                {creatingChallenge ? 'তৈরি হচ্ছে…' : 'বন্ধুকে চ্যালেঞ্জ পাঠান'}
              </button>
            </div>
          </div>

          {shareChallengeUrl && (
            <div className="mt-3 rounded-xl border border-teal-200 bg-teal-50/70 p-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-bold text-[#0B5A54] break-all">{shareChallengeUrl}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(shareChallengeUrl);
                  void notify('success', 'লিংক কপি হয়েছে!');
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
        {weakestTopic ? (
          <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-black text-amber-950 m-0">
                পরবর্তী করণীয়: {weakestTopic[0]}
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
        ) : null}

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
              <button
                type="button"
                disabled={savingReminder}
                onClick={saveReminderOptIn}
                className="bg-[#0B5A54] hover:bg-[#0F766E] text-white px-3 py-1.5 rounded-lg text-xs font-bold border-none cursor-pointer disabled:opacity-60"
              >
                {savingReminder ? 'সেভ হচ্ছে…' : 'রিমাইন্ডার চালু করুন'}
              </button>
            </div>
          </div>
        ) : null}

        {/* leaderboard opt-in */}
        {result.saved ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-4 space-y-2">
            <p className="text-xs font-black text-gray-900 m-0 flex items-center gap-1.5">
              <Trophy className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" /> লিডারবোর্ডে নাম দেখাতে চাও?
            </p>
            <p className="text-[10px] text-gray-500 m-0">
              নাম না দিলে তোমার ইমেইল মাস্ক করা থাকবে (j***@gmail.com)। ফাঁকা রাখলে নাম সরবে।
            </p>
            <div className="flex gap-2">
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={40}
                placeholder="তোমার নাম (ঐচ্ছিক)"
                className="flex-1 min-h-[32px] px-2.5 py-1 text-xs rounded-lg border border-gray-200 bg-white text-gray-900 focus:outline-none focus:border-[#0B5A54]"
              />
              <button
                type="button"
                disabled={savingName}
                onClick={saveName}
                className="px-3 py-1 rounded-lg border border-gray-200 bg-gray-50 hover:bg-gray-100 text-xs font-bold text-gray-800 cursor-pointer disabled:opacity-60"
              >
                {savingName ? '…' : 'সেভ'}
              </button>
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
                    <CheckCircle2 className="w-3 h-3" aria-hidden="true" /> ঠিক
                  </span>
                ) : (
                  <span className="text-[10px] font-black text-rose-700 bg-rose-50 rounded-full px-2 py-0.5 flex items-center gap-1">
                    <XCircle className="w-3 h-3" aria-hidden="true" /> ভুল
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
                      {isCorrect ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" /> : null}
                      {isMine && !isCorrect ? <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" aria-hidden="true" /> : null}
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
            <Trophy className="w-3.5 h-3.5 text-amber-500" aria-hidden="true" /> আজকের লিডারবোর্ড (টপ ২০)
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
