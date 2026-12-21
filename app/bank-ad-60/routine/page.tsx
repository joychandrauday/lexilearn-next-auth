'use client';

import React, { useEffect, useState, useMemo } from 'react';
import Link from 'next/link';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Search,
  Play,
  Star,
  FileEdit,
  Flame,
  Sparkles,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import StudyTimerModal from '@/components/bank-ad/StudyTimerModal';
import { computeBankAdSchedule, formatDhakaCalendarDate, getDhakaDateStr } from '@/lib/bank-ad/schedule';
import { toBnDigits } from '@/lib/bn-digits';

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

interface PlanBlock {
  _id: string;
  dayNumber: number;
  phase: string;
  timeBlock: string;
  subject: string;
  topics: string;
  estimatedMinutes: number;
  blockIndex: number;
  progress?: {
    status: 'Not Started' | 'In Progress' | 'Done' | 'Needs Revision';
    actualMinutes: number;
    confidence: number;
    notes: string;
  } | null;
}

export default function BankAdRoutinePage() {
  const [blocks, setBlocks] = useState<PlanBlock[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isGuest, setIsGuest] = useState(false);

  const [startDate, setStartDate] = useState<string>('');
  const [dayOffDates, setDayOffDates] = useState<string[]>([]);
  const [isTodayDayOff, setIsTodayDayOff] = useState<boolean>(false);
  const [togglingDayOff, setTogglingDayOff] = useState<boolean>(false);
  const [currentDay, setCurrentDay] = useState<number>(1);
  const [hasInitializedDay, setHasInitializedDay] = useState(false);

  // Filters & Week/Day Navigator
  const [selectedWeek, setSelectedWeek] = useState<number>(1);
  const [selectedDayNumber, setSelectedDayNumber] = useState<number | 'All'>(1);
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Inline notes drawer
  const [openNoteBlockId, setOpenNoteBlockId] = useState<string | null>(null);
  const [noteText, setNoteText] = useState<string>('');
  const [savingNote, setSavingNote] = useState<boolean>(false);

  // Timer modal
  const [timerModalOpen, setTimerModalOpen] = useState(false);
  const [activeTimerBlock, setActiveTimerBlock] = useState<{
    id: string;
    title: string;
    minutes: number;
  } | null>(null);

  const fetchBlocks = async () => {
    setLoadError(null);
    try {
      const [blocksRes, overviewRes] = await Promise.all([
        fetch('/api/bank-ad/blocks', { cache: 'no-store' }),
        fetch('/api/bank-ad/overview', { cache: 'no-store' }),
      ]);

      const blocksData = await blocksRes.json().catch(() => ({}));
      const overviewData = await overviewRes.json().catch(() => ({}));

      if (!blocksRes.ok) {
        throw new Error(blocksData?.error || 'রুটিন ব্লক লোড করা যায়নি');
      }

      setBlocks(Array.isArray(blocksData.blocks) ? blocksData.blocks : []);
      setIsGuest(Boolean(blocksData.isGuest || overviewData?.isGuest));
      setStartDate(overviewData?.enrollment?.startDate || getDhakaDateStr());
      setDayOffDates(Array.isArray(overviewData?.dayOffDates) ? overviewData.dayOffDates : []);
      setIsTodayDayOff(Boolean(overviewData?.isTodayDayOff));

      const day = overviewData?.currentDay || 1;
      setCurrentDay(day);
      if (!hasInitializedDay) {
        setSelectedDayNumber(day);
        setSelectedWeek(Math.ceil(day / 7));
        setHasInitializedDay(true);
      }
    } catch (err: any) {
      const msg = err?.message || 'রুটিন লোড করতে ব্যর্থ হয়েছে';
      setLoadError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBlocks();
  }, []);

  const requireAuthToast = () => {
    if (isGuest) {
      toast.info('অগ্রগতি সেভ করতে অনুগ্রহ করে লগইন করুন');
      return true;
    }
    return false;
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
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        toast.success(
          json.isTodayDayOff
            ? 'আজকের দিনটি বিরতি (Day Off) নেওয়া হয়েছে। রুটিন ১ দিন পিছিয়ে গেছে!'
            : 'বিরতি বাতিল করে আজকের রুটিন পুনরায় চালু করা হয়েছে!'
        );
        await fetchBlocks();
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

  const handleUpdateProgress = async (
    blockId: string,
    updates: {
      status?: string;
      actualMinutes?: number;
      addMinutes?: number;
      confidence?: number;
      notes?: string;
    }
  ) => {
    if (requireAuthToast()) return false;

    const prevBlocks = blocks;
    setBlocks((prev) =>
      prev.map((b) => {
        if (b._id !== blockId) return b;
        return {
          ...b,
          progress: {
            status: (updates.status || b.progress?.status || 'Not Started') as any,
            actualMinutes:
              updates.addMinutes !== undefined
                ? (b.progress?.actualMinutes || 0) + updates.addMinutes
                : updates.actualMinutes !== undefined
                ? updates.actualMinutes
                : b.progress?.actualMinutes || 0,
            confidence:
              updates.confidence !== undefined ? updates.confidence : b.progress?.confidence || 0,
            notes: updates.notes !== undefined ? updates.notes : b.progress?.notes || '',
          },
        };
      })
    );

    try {
      const res = await fetch('/api/bank-ad/blocks/progress', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ blockId, ...updates }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err?.error || 'অগ্রগতি সংরক্ষণ ব্যর্থ হয়েছে');
        setBlocks(prevBlocks);
        return false;
      }

      window.dispatchEvent(new Event('bank-ad-updated'));
      return true;
    } catch {
      toast.error('সার্ভারে যোগাযোগ করা যায়নি');
      setBlocks(prevBlocks);
      return false;
    }
  };

  const handleSaveNotes = async (blockId: string) => {
    setSavingNote(true);
    const ok = await handleUpdateProgress(blockId, { notes: noteText });
    setSavingNote(false);
    if (ok) {
      setOpenNoteBlockId(null);
      toast.success('নোট সংরক্ষিত হয়েছে!');
    }
  };

  // Per-day completion count for the Day Strip
  const dayStatsMap = useMemo(() => {
    const map = new Map<number, { done: number; total: number }>();
    for (const b of blocks) {
      const cur = map.get(b.dayNumber) || { done: 0, total: 0 };
      cur.total += 1;
      if (b.progress?.status === 'Done') cur.done += 1;
      map.set(b.dayNumber, cur);
    }
    return map;
  }, [blocks]);

  const subjects = useMemo(() => {
    const set = new Set<string>();
    blocks.forEach((b) => {
      if (b.subject) set.add(decodeHtml(b.subject));
    });
    return ['All', ...Array.from(set)];
  }, [blocks]);

  const filteredBlocks = useMemo(() => {
    const hasSearchOrFilter =
      selectedSubject !== 'All' || selectedStatus !== 'All' || searchQuery.trim().length > 0;

    return blocks.filter((b) => {
      if (!hasSearchOrFilter && selectedDayNumber !== 'All' && b.dayNumber !== selectedDayNumber) {
        return false;
      }
      if (selectedSubject !== 'All' && decodeHtml(b.subject) !== selectedSubject) {
        return false;
      }
      if (selectedStatus !== 'All') {
        const curStatus = b.progress?.status || 'Not Started';
        if (curStatus !== selectedStatus) return false;
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const inTopic = decodeHtml(b.topics).toLowerCase().includes(q);
        const inSubject = decodeHtml(b.subject).toLowerCase().includes(q);
        const inDay = `day ${b.dayNumber}`.includes(q) || `${b.dayNumber}` === q;
        if (!inTopic && !inSubject && !inDay) return false;
      }
      return true;
    });
  }, [blocks, selectedSubject, selectedStatus, selectedDayNumber, searchQuery]);

  const daysGrouped = useMemo(() => {
    const map = new Map<number, PlanBlock[]>();
    for (const b of filteredBlocks) {
      if (!map.has(b.dayNumber)) map.set(b.dayNumber, []);
      map.get(b.dayNumber)!.push(b);
    }
    return Array.from(map.entries()).sort((a, b) => a[0] - b[0]);
  }, [filteredBlocks]);

  const schedule = useMemo(() => {
    if (!startDate) return null;
    return computeBankAdSchedule(startDate, dayOffDates);
  }, [startDate, dayOffDates]);

  const getCalendarDate = (dayNum: number) => {
    if (!schedule) return '';
    const dateStr = schedule.dayCalendarDates[dayNum];
    if (!dateStr) return '';
    return formatDhakaCalendarDate(dateStr, { weekday: 'short', month: 'short', day: 'numeric' });
  };

  // Days in the currently selected week (Weeks 1..8 have 7 days, Week 9 has Days 57..60)
  const weekDays = useMemo(() => {
    const start = (selectedWeek - 1) * 7 + 1;
    const end = Math.min(60, selectedWeek * 7);
    const list: number[] = [];
    for (let d = start; d <= end; d++) list.push(d);
    return list;
  }, [selectedWeek]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-36 rounded-3xl bg-cream border border-line" />
        <div className="h-24 rounded-2xl bg-cream border border-line" />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-44 rounded-2xl bg-cream border border-line" />
          ))}
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="bg-white border border-line rounded-3xl p-8 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-warning-text mx-auto" />
        <div className="space-y-1">
          <h3 className="text-base font-bold text-ink">রুটিন লোড করা যায়নি</h3>
          <p className="text-xs text-muted">{loadError}</p>
        </div>
        <button
          onClick={() => {
            setLoading(true);
            fetchBlocks();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>পুনরায় চেষ্টা করুন</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-in fade-in">
      {isGuest && (
        <div className="p-3.5 rounded-2xl bg-primary-tint border border-teal-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-ink">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary flex-shrink-0" />
            <p className="text-xs sm:text-sm font-medium">
              সম্পূর্ণ ৬০ দিনের রুটিন দেখতে পাচ্ছেন। প্রগ্রেস ও নোট সেভ করতে লগইন করুন।
            </p>
          </div>
          <Link
            href="/login"
            className="px-3.5 py-1.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold text-xs self-start sm:self-auto"
          >
            লগইন করুন
          </Link>
        </div>
      )}

      {/* Header & Week/Day Navigator */}
      <div className="bg-cream border border-line rounded-3xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="text-xl sm:text-2xl font-black text-ink tracking-tight">
                ৬০ দিনের ব্লক রুটিন
              </h2>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-primary-tint text-primary border border-teal-200 font-bold">
                ২৪০ ব্লক
              </span>
            </div>
            <p className="text-xs sm:text-sm text-muted">
              সহজে ট্র্যাক করতে সপ্তাহ ও দিন বেছে নিন — আজকে আপনি <strong className="text-ink">Day {toBnDigits(currentDay)}</strong>-এ আছেন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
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
              type="button"
              onClick={() => {
                setSelectedDayNumber(currentDay);
                setSelectedWeek(Math.ceil(currentDay / 7));
                setSelectedSubject('All');
                setSelectedStatus('All');
                setSearchQuery('');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition"
            >
              <Flame className="w-3.5 h-3.5 fill-white" />
              <span>আজকে যান (Day {toBnDigits(currentDay)})</span>
            </button>

            <button
              type="button"
              onClick={() => setSelectedDayNumber((prev) => (prev === 'All' ? currentDay : 'All'))}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold border transition ${
                selectedDayNumber === 'All'
                  ? 'bg-primary text-white border-primary'
                  : 'bg-white text-ink border-line hover:border-primary'
              }`}
            >
              {selectedDayNumber === 'All' ? 'শুধু ১ দিন দেখুন' : 'সব ৬০ দিন দেখুন'}
            </button>
          </div>
        </div>

        {/* Week Selector Tabs (সপ্তাহ ১-৯) */}
        <div className="pt-3 border-t border-line space-y-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {Array.from({ length: 9 }, (_, idx) => idx + 1).map((w) => {
              const active = selectedWeek === w && selectedDayNumber !== 'All';
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => {
                    setSelectedWeek(w);
                    const firstDayOfWeek = (w - 1) * 7 + 1;
                    setSelectedDayNumber(
                      currentDay >= firstDayOfWeek && currentDay <= w * 7 ? currentDay : firstDayOfWeek
                    );
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold whitespace-nowrap border transition ${
                    active
                      ? 'bg-primary text-white border-primary'
                      : 'bg-white text-muted border-line hover:text-ink hover:border-primary'
                  }`}
                >
                  সপ্তাহ {toBnDigits(w)}
                </button>
              );
            })}
          </div>

          {/* Days inside selected week */}
          {selectedDayNumber !== 'All' && (
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {weekDays.map((d) => {
                const isSelected = selectedDayNumber === d;
                const isToday = d === currentDay;
                const stat = dayStatsMap.get(d) || { done: 0, total: 4 };
                const allDone = stat.total > 0 && stat.done === stat.total;

                return (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setSelectedDayNumber(d)}
                    className={`p-2.5 rounded-2xl border text-left transition ${
                      isSelected
                        ? 'bg-primary text-white border-primary shadow-xs'
                        : isToday
                        ? 'bg-warning-bg/70 text-ink border-amber-300'
                        : allDone
                        ? 'bg-primary-tint/60 text-ink border-teal-200'
                        : 'bg-white text-ink border-line hover:border-primary'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-black">Day {d}</span>
                      {allDone ? (
                        <CheckCircle2 className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-primary'}`} />
                      ) : isToday ? (
                        <span className={`w-2 h-2 rounded-full ${isSelected ? 'bg-white' : 'bg-amber-500 animate-pulse'}`} />
                      ) : null}
                    </div>
                    <p className={`text-[10px] mt-0.5 truncate ${isSelected ? 'text-white/85' : 'text-muted'}`}>
                      {getCalendarDate(d) || `${toBnDigits(stat.done)}/${toBnDigits(stat.total)}`}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Compact Filter Bar */}
      <div className="bg-white border border-line rounded-2xl p-3.5 flex flex-col sm:flex-row gap-2.5">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="টপিক, বিষয় বা দিন (যেমন: Math, Day 5) খুঁজুন…"
            className="w-full pl-9 pr-3 py-2 rounded-xl border border-line bg-cream/40 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary"
          />
        </div>

        <select
          value={selectedSubject}
          onChange={(e) => setSelectedSubject(e.target.value)}
          className="px-3 py-2 rounded-xl border border-line bg-white text-xs font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-primary"
        >
          {subjects.map((sub) => (
            <option key={sub} value={sub}>
              {sub === 'All' ? 'সব বিষয়' : sub}
            </option>
          ))}
        </select>

        <select
          value={selectedStatus}
          onChange={(e) => setSelectedStatus(e.target.value)}
          className="px-3 py-2 rounded-xl border border-line bg-white text-xs font-semibold text-ink focus:outline-none focus:ring-2 focus:ring-primary"
        >
          <option value="All">সব স্ট্যাটাস</option>
          <option value="Not Started">বাকি আছে</option>
          <option value="In Progress">চলমান</option>
          <option value="Done">সম্পন্ন</option>
        </select>
      </div>

      {/* Day Cards */}
      {daysGrouped.length === 0 ? (
        <div className="bg-white border border-line rounded-3xl p-8 text-center space-y-2">
          <p className="text-sm font-bold text-ink">কোনো স্টাডি ব্লক পাওয়া যায়নি</p>
          <p className="text-xs text-muted">ফিল্টার বা সার্চ পরিবর্তন করে আবার দেখুন।</p>
        </div>
      ) : (
        <div className="space-y-6">
          {daysGrouped.map(([dayNum, dayBlocks]) => {
            const doneCount = dayBlocks.filter((b) => b.progress?.status === 'Done').length;
            const isToday = dayNum === currentDay;
            return (
              <div key={dayNum} className="bg-white border border-line rounded-3xl p-4 sm:p-6 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
                  <div className="flex items-center gap-2.5">
                    <span
                      className={`px-3 py-1 rounded-xl text-xs font-black ${
                        isToday ? 'bg-amber-500 text-white' : 'bg-primary-tint text-primary'
                      }`}
                    >
                      Day {toBnDigits(dayNum)}
                    </span>
                    {getCalendarDate(dayNum) && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
                        <Calendar className="w-3.5 h-3.5" />
                        {getCalendarDate(dayNum)}
                      </span>
                    )}
                    {isToday && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-warning-bg text-warning-text border border-amber-200">
                        আজকের দিন
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-muted">
                      সম্পন্ন: <strong className="text-primary">{toBnDigits(doneCount)}/{toBnDigits(dayBlocks.length)}</strong>
                    </span>
                    {selectedDayNumber !== 'All' && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={dayNum <= 1}
                          onClick={() => {
                            const prev = Math.max(1, dayNum - 1);
                            setSelectedDayNumber(prev);
                            setSelectedWeek(Math.ceil(prev / 7));
                          }}
                          className="p-1.5 rounded-lg border border-line hover:bg-cream disabled:opacity-40"
                          title="আগের দিন"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={dayNum >= 60}
                          onClick={() => {
                            const next = Math.min(60, dayNum + 1);
                            setSelectedDayNumber(next);
                            setSelectedWeek(Math.ceil(next / 7));
                          }}
                          className="p-1.5 rounded-lg border border-line hover:bg-cream disabled:opacity-40"
                          title="পরের দিন"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {dayBlocks.map((block) => {
                    const status = block.progress?.status || 'Not Started';
                    const isDone = status === 'Done';
                    const actualMinutes = block.progress?.actualMinutes || 0;
                    const confidence = block.progress?.confidence || 0;
                    const noteOpen = openNoteBlockId === block._id;

                    return (
                      <div
                        key={block._id}
                        className={`p-4 rounded-2xl border transition flex flex-col justify-between gap-3 ${
                          isDone
                            ? 'bg-primary-tint/45 border-teal-200'
                            : status === 'In Progress'
                            ? 'bg-sky-50/60 border-sky-200'
                            : 'bg-cream/40 border-line'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-lg bg-white border border-line text-ink">
                              {block.timeBlock}
                            </span>
                            <div className="flex items-center gap-1.5">
                              {actualMinutes > 0 && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-white border border-line text-muted">
                                  <Clock className="w-2.5 h-2.5" />
                                  {toBnDigits(actualMinutes)}মি
                                </span>
                              )}
                              <span className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-primary-tint text-primary border border-teal-200">
                                {decodeHtml(block.subject)}
                              </span>
                            </div>
                          </div>

                          <p className="text-sm font-bold text-ink leading-relaxed">
                            {decodeHtml(block.topics)}
                          </p>
                        </div>

                        <div className="space-y-2.5 pt-2.5 border-t border-line">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="inline-flex rounded-xl bg-white p-0.5 border border-line">
                              {(['Done', 'In Progress', 'Not Started'] as const).map((s) => (
                                <button
                                  key={s}
                                  type="button"
                                  onClick={() => handleUpdateProgress(block._id, { status: s })}
                                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition ${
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

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  if (noteOpen) {
                                    setOpenNoteBlockId(null);
                                  } else {
                                    setOpenNoteBlockId(block._id);
                                    setNoteText(block.progress?.notes || '');
                                  }
                                }}
                                className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border transition ${
                                  block.progress?.notes
                                    ? 'bg-warning-bg text-warning-text border-amber-200'
                                    : 'bg-white text-muted border-line hover:text-ink'
                                }`}
                              >
                                <FileEdit className="w-3 h-3" />
                                <span>নোট</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTimerBlock({
                                    id: block._id,
                                    title: `Day ${dayNum} • ${decodeHtml(block.subject)}`,
                                    minutes: block.estimatedMinutes || 60,
                                  });
                                  setTimerModalOpen(true);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-primary-tint hover:bg-primary text-primary hover:text-white border border-teal-200 transition"
                              >
                                <Play className="w-3 h-3 fill-current" />
                                <span>{toBnDigits(block.estimatedMinutes)}মি</span>
                              </button>
                            </div>
                          </div>

                          {/* Confidence rating */}
                          <div className="flex items-center justify-between text-[11px] text-muted">
                            <span>আত্মবিশ্বাস:</span>
                            <div className="flex items-center gap-1">
                              {[1, 2, 3, 4, 5].map((star) => (
                                <button
                                  key={star}
                                  type="button"
                                  onClick={() => handleUpdateProgress(block._id, { confidence: star })}
                                  className="p-0.5"
                                  title={`${star} স্টার`}
                                >
                                  <Star
                                    className={`w-3.5 h-3.5 ${
                                      star <= confidence
                                        ? 'fill-amber-400 text-amber-500'
                                        : 'text-gray-300'
                                    }`}
                                  />
                                </button>
                              ))}
                            </div>
                          </div>

                          {noteOpen && (
                            <div className="pt-2 space-y-2">
                              <textarea
                                rows={2}
                                value={noteText}
                                onChange={(e) => setNoteText(e.target.value)}
                                placeholder="এই সেশনের মূল সূত্র, ভুল বা মনে রাখার পয়েন্ট লিখুন…"
                                className="w-full rounded-xl border border-line bg-white p-2.5 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary"
                              />
                              <div className="flex justify-end gap-2">
                                <button
                                  type="button"
                                  onClick={() => setOpenNoteBlockId(null)}
                                  className="px-2.5 py-1 text-xs text-muted hover:text-ink"
                                >
                                  বন্ধ
                                </button>
                                <button
                                  type="button"
                                  disabled={savingNote}
                                  onClick={() => handleSaveNotes(block._id)}
                                  className="px-3 py-1 rounded-lg bg-primary text-white text-xs font-bold hover:bg-primary-dark disabled:opacity-50"
                                >
                                  {savingNote ? 'সেভ…' : 'নোট সেভ'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {activeTimerBlock && (
        <StudyTimerModal
          isOpen={timerModalOpen}
          onClose={() => setTimerModalOpen(false)}
          blockTitle={activeTimerBlock.title}
          defaultMinutes={activeTimerBlock.minutes}
          onLogMinutes={async (minutes, markDone) => {
            if (isGuest) {
              toast.info(`আপনি ${minutes} মিনিট পড়েছেন! সেভ করতে লগইন করুন।`);
              return;
            }
            const ok = await handleUpdateProgress(activeTimerBlock.id, {
              status: markDone ? 'Done' : 'In Progress',
              addMinutes: minutes,
            });
            if (ok) {
              toast.success(
                markDone
                  ? `🎉 ${minutes} মিনিট লগ করে ব্লক সম্পন্ন করা হয়েছে!`
                  : `⏱️ ${minutes} মিনিট যোগ করা হয়েছে!`
              );
            }
          }}
        />
      )}
    </div>
  );
}
