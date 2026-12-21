'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { toBnDigits } from '../../lib/bn-digits';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Award,
  BookOpen,
  ArrowRight,
  Play,
  RotateCcw,
  Sparkles,
  ChevronRight,
  Target,
  Settings,
  PauseCircle,
  PlayCircle,
  Star,
  FileEdit,
  AlertTriangle,
  FolderArchive,
  RefreshCw,
} from 'lucide-react';
import { toast } from 'sonner';
import StudyTimerModal from '@/components/bank-ad/StudyTimerModal';
import { formatDhakaCalendarDate, getDhakaDateStr } from '@/lib/bank-ad/schedule';

function decodeHtml(str?: string) {
  if (!str) return '';
  return str
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'")
    .trim();
}

interface OverviewData {
  enrollment: {
    startDate: string;
    targetPreliNetScore: number;
    status: string;
    dayOffDates?: string[];
  };
  currentDay: number;
  isTodayDayOff?: boolean;
  todayDate?: string;
  endDate?: string;
  dayOffDates?: string[];
  totalDayOffs?: number;
  stats: {
    totalBlocks: number;
    completedBlocks: number;
    inProgressBlocks: number;
    routineProgressPercent: number;
    hoursLogged: number;
    totalTopics: number;
    masteredTopics: number;
    syllabusMasteryPercent: number;
    mocksCount: number;
    avgMockNetScore: number;
    totalErrors: number;
    pendingErrors: number;
    resolvedErrors: number;
  };
  subjectSummary: Array<{
    subject: string;
    total: number;
    notStarted: number;
    conceptDone: number;
    mcqsDone: number;
    mastered: number;
    lastMinFlagged: number;
    masteryPercent: number;
  }>;
  todayBlocks: Array<{
    _id: string;
    dayNumber: number;
    phase: string;
    timeBlock: string;
    subject: string;
    topics: string;
    estimatedMinutes: number;
    blockIndex: number;
    progress?: {
      status: string;
      actualMinutes: number;
      confidence: number;
      notes: string;
    };
  }>;
  isGuest: boolean;
}

export default function BankAdDashboardPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [startDateInput, setStartDateInput] = useState('');
  const [targetScoreInput, setTargetScoreInput] = useState(70);
  const [savingConfig, setSavingConfig] = useState(false);
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [togglingDayOff, setTogglingDayOff] = useState(false);

  // Timer modal state
  const [timerModalOpen, setTimerModalOpen] = useState(false);
  const [activeTimerBlock, setActiveTimerBlock] = useState<{
    id: string;
    title: string;
    minutes: number;
  } | null>(null);

  const fetchData = async () => {
    setLoadError(null);
    try {
      const res = await fetch('/api/bank-ad/overview', { cache: 'no-store' });
      const json = await res.json();
      if (!res.ok || !json?.stats) {
        throw new Error(json?.error || 'তথ্য লোড করা যায়নি');
      }
      setData(json);
      setStartDateInput(json.enrollment?.startDate || getDhakaDateStr());
      setTargetScoreInput(json.enrollment?.targetPreliNetScore || 70);
    } catch (err: any) {
      const msg = err?.message || 'তথ্য লোড করতে সমস্যা হয়েছে';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const requireAuthToast = () => {
    if (data?.isGuest) {
      toast.info('অগ্রগতি সেভ করতে অনুগ্রহ করে লগইন করুন');
      return true;
    }
    return false;
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (requireAuthToast()) return;
    setSavingConfig(true);
    try {
      const res = await fetch('/api/bank-ad/enroll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          startDate: startDateInput,
          targetPreliNetScore: targetScoreInput,
        }),
      });
      const resData = await res.json();
      if (res.ok) {
        toast.success('প্ল্যান কনফিগারেশন সংরক্ষিত হয়েছে!');
        setShowConfigModal(false);
        await fetchData();
        window.dispatchEvent(new Event('bank-ad-updated'));
      } else {
        toast.error(resData.error || 'সংরক্ষণ ব্যর্থ হয়েছে');
      }
    } catch {
      toast.error('সংরক্ষণ ব্যর্থ হয়েছে');
    } finally {
      setSavingConfig(false);
    }
  };

  const handleToggleDayOff = async () => {
    if (requireAuthToast()) return;
    setTogglingDayOff(true);
    try {
      const res = await fetch('/api/bank-ad/day-off', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'toggle' }),
      });
      const json = await res.json();
      if (res.ok) {
        toast.success(
          json.isTodayDayOff
            ? 'আজকের দিনটি Day Off নেওয়া হয়েছে। রুটিন ১ দিন পিছিয়ে গেছে!'
            : 'বিরতি বাতিল করে আজকের রুটিন পুনরায় চালু হয়েছে!'
        );
        await fetchData();
        window.dispatchEvent(new Event('bank-ad-updated'));
      } else {
        toast.error(json.error || 'Day Off আপডেট করতে ব্যর্থ হয়েছে');
      }
    } catch {
      toast.error('Day Off আপডেট করতে ব্যর্থ হয়েছে');
    } finally {
      setTogglingDayOff(false);
    }
  };

  const handleUpdateBlockStatus = async (
    blockId: string,
    nextStatus: 'Done' | 'In Progress' | 'Not Started'
  ) => {
    if (requireAuthToast()) return;

    const prevSnapshot = data;
    setData((prev) =>
      prev
        ? {
            ...prev,
            todayBlocks: prev.todayBlocks.map((b) =>
              b._id === blockId
                ? {
                    ...b,
                    progress: {
                      status: nextStatus,
                      actualMinutes: b.progress?.actualMinutes || 0,
                      confidence: b.progress?.confidence || 0,
                      notes: b.progress?.notes || '',
                    },
                  }
                : b
            ),
          }
        : prev
    );

    try {
      const res = await fetch('/api/bank-ad/blocks/progress', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ blockId, status: nextStatus }),
      });
      if (res.ok) {
        toast.success(
          nextStatus === 'Done'
            ? '🎉 ব্লক সম্পন্ন হয়েছে!'
            : nextStatus === 'In Progress'
            ? 'ব্লক চলমান হিসেবে চিহ্নিত হয়েছে'
            : 'ব্লক স্ট্যাটাস বাকি হিসেবে সেট হয়েছে'
        );
        await fetchData();
        window.dispatchEvent(new Event('bank-ad-updated'));
      } else {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || 'আপডেট করতে ব্যর্থ হয়েছে');
        setData(prevSnapshot);
      }
    } catch {
      toast.error('সার্ভারে যোগাযোগ করা যায়নি');
      setData(prevSnapshot);
    }
  };

  const handleLogTimerMinutes = async (minutes: number, markDone: boolean) => {
    if (!activeTimerBlock) return;
    if (data?.isGuest) {
      toast.info(`আপনি ${minutes} মিনিট পড়েছেন! সেভ করতে লগইন করুন।`);
      return;
    }

    try {
      const res = await fetch('/api/bank-ad/blocks/progress', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blockId: activeTimerBlock.id,
          status: markDone ? 'Done' : 'In Progress',
          addMinutes: minutes,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        toast.error(json?.error || 'সময় সংরক্ষণ করা যায়নি');
        return;
      }
      toast.success(
        markDone
          ? `🎉 ${minutes} মিনিট লগ করে ব্লক সম্পন্ন করা হয়েছে!`
          : `⏱️ ${minutes} মিনিট যোগ করা হয়েছে!`
      );
      await fetchData();
      window.dispatchEvent(new Event('bank-ad-updated'));
    } catch {
      toast.error('সময় সংরক্ষণের সময় নেটওয়ার্ক সমস্যা হয়েছে');
    }
  };

  if (loading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-44 rounded-3xl bg-cream border border-line" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-28 rounded-2xl bg-cream border border-line" />
          ))}
        </div>
        <div className="h-72 rounded-3xl bg-cream border border-line" />
      </div>
    );
  }

  if (loadError && !data) {
    return (
      <div className="bg-white border border-line rounded-3xl p-8 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-warning-text mx-auto" />
        <div className="space-y-1">
          <h3 className="text-base font-bold text-ink">মিশন ড্যাশবোর্ড লোড করা যায়নি</h3>
          <p className="text-xs text-muted">{loadError}</p>
        </div>
        <button
          onClick={() => {
            setLoading(true);
            fetchData();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>আবার চেষ্টা করুন</span>
        </button>
      </div>
    );
  }

  const currentDay = data?.currentDay || 1;
  const isTodayDayOff = Boolean(data?.isTodayDayOff);
  const startDateStr = data?.enrollment?.startDate || getDhakaDateStr();
  const endDateStr = data?.endDate || startDateStr;
  const totalDayOffs = data?.totalDayOffs || 0;
  const todayCompletedCount = (data?.todayBlocks || []).filter(
    (b) => b.progress?.status === 'Done'
  ).length;
  const dayPercent = Math.round((currentDay / 60) * 100);

  return (
    <div className="space-y-6 animate-in fade-in">
      {/* Guest Notice */}
      {data?.isGuest && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-primary-tint border border-teal-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-ink">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-primary flex-shrink-0" />
            <p className="text-xs sm:text-sm font-medium">
              আপনি প্রিভিউ মোডে আছেন। প্রতিদিনের ব্লক সম্পন্ন ও নোট সেভ রাখতে লগইন করুন।
            </p>
          </div>
          <Link
            href="/login"
            className="px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold text-xs whitespace-nowrap self-start sm:self-auto transition"
          >
            লগইন / রেজিস্ট্রেশন
          </Link>
        </div>
      )}

      {/* Mission Hero Card */}
      <div className="bg-cream border border-line rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-line text-primary text-xs font-bold">
                <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-500" />
                <span>দিন {toBnDigits(currentDay)} / ৬০</span>
              </span>
              <span className="text-xs font-semibold text-muted">
                • আজ সম্পন্ন: <strong className="text-ink">{toBnDigits(todayCompletedCount)}/৪</strong> সেশন
              </span>
            </div>

            <h2 className="text-xl sm:text-2xl font-black text-ink tracking-tight">
              বাংলাদেশ ব্যাংক AD ৬০ দিনের মিশন
            </h2>
            <p className="text-muted text-xs sm:text-sm leading-relaxed">
              প্রতিদিন ৪টি ফোকাসড সেশন শেষ করুন — নিচের আজকের টাস্কগুলো এক ক্লিকে ট্র্যাক করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={handleToggleDayOff}
              disabled={togglingDayOff}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl font-semibold text-xs border transition disabled:opacity-50 ${
                isTodayDayOff
                  ? 'bg-primary hover:bg-primary-dark text-white border-primary'
                  : 'bg-white hover:bg-rose-50 text-danger border-rose-200'
              }`}
            >
              {isTodayDayOff ? (
                <>
                  <PlayCircle className="w-4 h-4" />
                  <span>{togglingDayOff ? 'আপডেট…' : 'বিরতি বাতিল'}</span>
                </>
              ) : (
                <>
                  <PauseCircle className="w-4 h-4" />
                  <span>{togglingDayOff ? 'আপডেট…' : 'আজ বিরতি নিন'}</span>
                </>
              )}
            </button>

            <button
              onClick={() => setShowConfigModal(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white hover:bg-primary-tint text-ink font-semibold text-xs border border-line transition"
            >
              <Settings className="w-3.5 h-3.5 text-muted" />
              <span>তারিখ ও টার্গেট</span>
            </button>

            <Link
              href="/bank-ad-60/routine"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold text-xs transition"
            >
              <span>পূর্ণ রুটিন</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        </div>

        {/* 60-day timeline bar */}
        <div className="space-y-2 pt-4 border-t border-line">
          <div className="w-full h-2 rounded-full bg-white border border-line overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500"
              style={{ width: `${dayPercent}%` }}
            />
          </div>
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted">
            <div className="flex flex-wrap items-center gap-2">
              <Calendar className="w-3.5 h-3.5" />
              <span>
                শুরু: <strong className="text-ink">{formatDhakaCalendarDate(startDateStr, { day: 'numeric', month: 'short', year: 'numeric' })}</strong>
              </span>
              <span>•</span>
              <span>
                সমাপ্তি: <strong className="text-ink">{formatDhakaCalendarDate(endDateStr, { day: 'numeric', month: 'short', year: 'numeric' })}</strong>
              </span>
              {totalDayOffs > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-50 text-danger border border-rose-200 text-[10px] font-bold">
                  {toBnDigits(totalDayOffs)} দিন বিরতি
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5">
              <Target className="w-3.5 h-3.5 text-primary" />
              <span>
                টার্গেট প্রিলি কাটঅফ: <strong className="text-primary">{toBnDigits(data?.enrollment.targetPreliNetScore || 70)}+</strong>
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Day Off Active Banner */}
      {isTodayDayOff && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-ink">
          <div className="flex items-start sm:items-center gap-3">
            <PauseCircle className="w-5 h-5 text-danger flex-shrink-0 mt-0.5 sm:mt-0" />
            <div className="space-y-0.5">
              <p className="text-xs sm:text-sm font-bold text-ink">
                আজ আপনার বিরতির দিন (Day Off)
              </p>
              <p className="text-xs text-muted">
                রুটিন ১ দিন পিছিয়ে দেওয়া হয়েছে — চাইলে এখনই বিরতি বাতিল করে পড়া শুরু করতে পারেন।
              </p>
            </div>
          </div>
          <button
            onClick={handleToggleDayOff}
            disabled={togglingDayOff}
            className="px-3.5 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold text-xs whitespace-nowrap self-start sm:self-auto transition disabled:opacity-50"
          >
            বিরতি বাতিল করুন
          </button>
        </div>
      )}

      {/* PRIMARY ACTION: Today's 4 Study Blocks */}
      <div className="bg-white border border-line rounded-3xl p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-black text-ink">
              আজকের ৪টি স্টাডি ব্লক (Day {toBnDigits(currentDay)})
            </h3>
            <p className="text-xs text-muted">
              পড়া শুরু করতে টাইমার চাপুন অথবা কাজ শেষ হলে &ldquo;সম্পন্ন&rdquo; বাটনে ক্লিক করুন।
            </p>
          </div>
          <Link
            href="/bank-ad-60/routine"
            className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:text-primary-dark transition self-start sm:self-auto"
          >
            <span>সকল ৬০ দিনের রুটিন</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          {data?.todayBlocks && data.todayBlocks.length > 0 ? (
            data.todayBlocks.map((block) => {
              const status = block.progress?.status || 'Not Started';
              const isDone = status === 'Done';
              const actualMinutes = block.progress?.actualMinutes || 0;
              const confidence = block.progress?.confidence || 0;
              const hasNotes = Boolean(block.progress?.notes);

              return (
                <div
                  key={block._id}
                  className={`p-4 sm:p-5 rounded-2xl border transition-all flex flex-col justify-between gap-3.5 ${
                    isDone
                      ? 'bg-primary-tint/50 border-teal-200'
                      : status === 'In Progress'
                      ? 'bg-sky-50/70 border-sky-200'
                      : 'bg-cream/60 border-line hover:border-primary'
                  }`}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-white text-ink border border-line">
                        {block.timeBlock}
                      </span>
                      <div className="flex items-center gap-1.5">
                        {actualMinutes > 0 && (
                          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-line text-muted">
                            {toBnDigits(actualMinutes)} মি.
                          </span>
                        )}
                        {confidence > 0 && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-warning-bg text-warning-text">
                            <Star className="w-2.5 h-2.5 fill-amber-500 text-warning-text" />
                            {confidence}
                          </span>
                        )}
                        {hasNotes && (
                          <span className="inline-flex items-center text-[10px] px-1.5 py-0.5 rounded bg-warning-bg text-warning-text" title="নোট আছে">
                            <FileEdit className="w-2.5 h-2.5" />
                          </span>
                        )}
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-primary-tint text-primary border border-teal-200">
                          {decodeHtml(block.subject)}
                        </span>
                      </div>
                    </div>

                    <h4 className="text-sm font-bold text-ink leading-relaxed">
                      {decodeHtml(block.topics)}
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-line">
                    <div className="inline-flex rounded-xl bg-white p-0.5 border border-line">
                      {(['Done', 'In Progress', 'Not Started'] as const).map((s) => (
                        <button
                          key={s}
                          type="button"
                          onClick={() => handleUpdateBlockStatus(block._id, s)}
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold transition ${
                            status === s
                              ? s === 'Done'
                                ? 'bg-primary text-white'
                                : s === 'In Progress'
                                ? 'bg-sky-700 text-white'
                                : 'bg-ink text-white'
                              : 'text-muted hover:text-ink'
                          }`}
                        >
                          {s === 'Done' ? 'সম্পন্ন' : s === 'In Progress' ? 'চলমান' : 'বাকি'}
                        </button>
                      ))}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setActiveTimerBlock({
                          id: block._id,
                          title: `${block.timeBlock} • ${decodeHtml(block.subject)}`,
                          minutes: block.estimatedMinutes || 60,
                        });
                        setTimerModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-primary-tint hover:bg-primary text-primary hover:text-white border border-teal-200 transition"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>টাইমার ({toBnDigits(block.estimatedMinutes)}মি)</span>
                    </button>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="col-span-2 text-center py-8 text-muted text-xs">
              আজকের কোনো ব্লক পাওয়া যায়নি।
            </div>
          )}
        </div>
      </div>

      {/* 4 Key Progress Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <Link href="/bank-ad-60/routine" className="bg-white border border-line hover:border-primary rounded-2xl p-4 sm:p-5 transition group">
          <div className="flex items-center justify-between text-muted mb-1.5">
            <span className="text-xs font-semibold">রুটিন অগ্রগতি</span>
            <CheckCircle2 className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl font-black text-ink">
            {toBnDigits(data?.stats.completedBlocks || 0)}
            <span className="text-xs font-normal text-muted"> / ২৪০</span>
          </div>
          <div className="w-full bg-primary-tint rounded-full h-1.5 mt-2">
            <div
              className="bg-primary h-1.5 rounded-full transition-all duration-500"
              style={{ width: `${data?.stats.routineProgressPercent || 0}%` }}
            />
          </div>
        </Link>

        <Link href="/bank-ad-60/syllabus" className="bg-white border border-line hover:border-primary rounded-2xl p-4 sm:p-5 transition group">
          <div className="flex items-center justify-between text-muted mb-1.5">
            <span className="text-xs font-semibold">সিলেবাস মাস্টারি</span>
            <BookOpen className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl font-black text-ink">
            {toBnDigits(data?.stats.masteredTopics || 0)}
            <span className="text-xs font-normal text-muted"> / {toBnDigits(data?.stats.totalTopics || 0)}</span>
          </div>
          <p className="text-[11px] text-muted mt-1">{toBnDigits(data?.stats.syllabusMasteryPercent || 0)}% টপিক রিভাইজড</p>
        </Link>

        <Link href="/bank-ad-60/mocks" className="bg-white border border-line hover:border-primary rounded-2xl p-4 sm:p-5 transition group">
          <div className="flex items-center justify-between text-muted mb-1.5">
            <span className="text-xs font-semibold">গড় মক স্কোর</span>
            <Award className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl font-black text-primary">
            {toBnDigits(data?.stats.avgMockNetScore || 0)}
            <span className="text-xs font-normal text-muted"> / ১০০</span>
          </div>
          <p className="text-[11px] text-muted mt-1">টার্গেট: {toBnDigits(data?.enrollment.targetPreliNetScore || 70)}+</p>
        </Link>

        <div className="bg-white border border-line rounded-2xl p-4 sm:p-5">
          <div className="flex items-center justify-between text-muted mb-1.5">
            <span className="text-xs font-semibold">মোট স্টাডি টাইম</span>
            <Clock className="w-4 h-4 text-primary" />
          </div>
          <div className="text-2xl font-black text-ink">
            {toBnDigits(data?.stats.hoursLogged || 0)}
            <span className="text-xs font-normal text-muted"> ঘণ্টা</span>
          </div>
          <p className="text-[11px] text-muted mt-1">টাইমার থেকে লগ করা</p>
        </div>
      </div>

      {/* Quick Vault Links + 80/20 Reminder */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        <Link
          href="/bank-ad-60/mistakes"
          className="bg-white border border-line hover:border-primary rounded-2xl p-4 flex items-center justify-between transition"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-danger">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink">মিসটেক ভল্ট</p>
              <p className="text-xs text-muted">
                সমাধান বাকি: {toBnDigits(data?.stats.pendingErrors || 0)}টি ভুল
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted" />
        </Link>

        <Link
          href="/bank-ad-60/resources"
          className="bg-white border border-line hover:border-primary rounded-2xl p-4 flex items-center justify-between transition"
        >
          <div className="flex items-center gap-3">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-primary-tint text-primary">
              <FolderArchive className="w-5 h-5" />
            </span>
            <div>
              <p className="text-sm font-bold text-ink">রিসোর্স ভল্ট</p>
              <p className="text-xs text-muted">বই, শিট ও জরুরি লিংক</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-muted" />
        </Link>

        <div className="bg-warning-bg/45 border border-amber-200 rounded-2xl p-4 flex items-center gap-3">
          <Flame className="w-5 h-5 text-warning-text fill-amber-500 flex-shrink-0" />
          <p className="text-xs text-ink leading-relaxed">
            <strong>৮০/২০ ফোকাস:</strong> প্রিলিতে Math, Analytical ও English (৬০ নম্বর) এবং রিটেনে Focus Writing + Translation।
          </p>
        </div>
      </div>

      {/* Subject-Wise Syllabus Mastery Grid */}
      <div className="bg-white border border-line rounded-3xl p-5 sm:p-7 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="text-base sm:text-lg font-black text-ink">বিষয়ভিত্তিক সিলেবাস অগ্রগতি</h3>
            <p className="text-xs text-muted">যেকোনো বিষয়ে ক্লিক করে বিস্তারিত টপিক চেকলিস্ট খুলুন।</p>
          </div>
          <Link
            href="/bank-ad-60/syllabus"
            className="inline-flex items-center gap-1 text-xs font-bold text-primary hover:text-primary-dark transition self-start sm:self-auto"
          >
            <span>সম্পূর্ণ সিলেবাস</span>
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {(data?.subjectSummary || []).map((sub) => (
            <Link
              key={sub.subject}
              href="/bank-ad-60/syllabus"
              className="p-4 rounded-2xl border border-line bg-cream/40 hover:border-primary hover:bg-white transition space-y-2.5"
            >
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-ink">{sub.subject}</span>
                <span className="text-xs font-black text-primary">{toBnDigits(sub.masteryPercent)}%</span>
              </div>
              <div className="w-full h-1.5 rounded-full bg-primary-tint overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all"
                  style={{ width: `${sub.masteryPercent}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] text-muted">
                <span>মাস্টার্ড: {toBnDigits(sub.mastered)} / {toBnDigits(sub.total)}</span>
                {sub.lastMinFlagged > 0 && (
                  <span className="px-1.5 py-0.5 rounded bg-warning-bg text-warning-text font-bold">
                    {toBnDigits(sub.lastMinFlagged)}★
                  </span>
                )}
              </div>
            </Link>
          ))}
        </div>
      </div>

      {/* Date & Target Settings Modal */}
      {showConfigModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
          <div className="bg-white border border-line rounded-3xl w-full max-w-sm p-6 shadow-xl relative text-ink space-y-4">
            <h3 className="text-base font-bold text-ink">প্ল্যান কনফিগারেশন</h3>
            <form onSubmit={handleSaveConfig} className="space-y-4 text-xs">
              <div>
                <label className="block text-muted mb-1 font-semibold">প্ল্যান শুরুর তারিখ (Day 1)</label>
                <input
                  type="date"
                  value={startDateInput}
                  onChange={(e) => setStartDateInput(e.target.value)}
                  className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink font-medium focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div>
                <label className="block text-muted mb-1 font-semibold">টার্গেট প্রিলি নেট স্কোর</label>
                <input
                  type="number"
                  min="50"
                  max="100"
                  value={targetScoreInput}
                  onChange={(e) => setTargetScoreInput(Number(e.target.value))}
                  className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink font-bold text-center focus:outline-none focus:ring-2 focus:ring-primary"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowConfigModal(false)}
                  className="px-3 py-2 rounded-xl text-muted hover:text-ink font-semibold"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={savingConfig}
                  className="px-4 py-2 bg-primary hover:bg-primary-dark text-white rounded-xl font-bold transition disabled:opacity-50"
                >
                  {savingConfig ? 'সেভ হচ্ছে…' : 'সংরক্ষণ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Timer Modal */}
      {activeTimerBlock && (
        <StudyTimerModal
          isOpen={timerModalOpen}
          onClose={() => setTimerModalOpen(false)}
          blockTitle={activeTimerBlock.title}
          defaultMinutes={activeTimerBlock.minutes}
          onLogMinutes={handleLogTimerMinutes}
        />
      )}
    </div>
  );
}
