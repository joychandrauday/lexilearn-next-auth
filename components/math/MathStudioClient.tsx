'use client';

import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import {
  CalculatorOutlined,
  ThunderboltOutlined,
  FileTextOutlined,
  CrownOutlined,
  SearchOutlined,
  ReloadOutlined,
  ClockCircleOutlined,
  ArrowRightOutlined,
  CloseOutlined,
  TrophyOutlined,
} from '@ant-design/icons';
import { toast } from 'sonner';

import {
  MATH_STREAMS,
  MathStreamConfig,
  getMathTopicLabel,
  toBanglaDigits,
} from '../../lib/math/syllabus-config';
import type { StreamCountsMap } from '../../lib/math/get-math-initial-data';
import MathStreamSelector from './MathStreamSelector';
import MathCard, { SavedMathAnswer } from './MathCard';
import MathWrittenViewer from './MathWrittenViewer';
import MathFormulaSheet from './MathFormulaSheet';

interface MathStudioClientProps {
  initialQuestions: any[];
  initialTotal: number;
  initialStreamCounts: StreamCountsMap;
  initialTopicCounts: Record<string, number>;
}

function formatSecondsBn(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  return `${toBanglaDigits(String(mins).padStart(2, '0'))}:${toBanglaDigits(String(rem).padStart(2, '0'))}`;
}

export default function MathStudioClient({
  initialQuestions,
  initialTotal,
  initialStreamCounts,
  initialTopicCounts,
}: MathStudioClientProps) {
  const { data: session } = useSession();
  const userEmail = session?.user?.email || '';

  // Stream & Mode
  const [activeStream, setActiveStream] = useState<'bank' | 'bcs' | 'primary_ntrca'>('bank');
  const [activeMode, setActiveMode] = useState<'drill' | 'written' | 'formulas'>('drill');

  // Filters
  const [activeTopic, setActiveTopic] = useState<string>('all');
  const [selectedExamTag, setSelectedExamTag] = useState<string>('all');
  const [difficulty, setDifficulty] = useState<string>('all');
  const [searchInput, setSearchInput] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [page, setPage] = useState<number>(1);

  // Data state (SSR hydrated for initial bank preli_mcq page 1)
  const [loading, setLoading] = useState<boolean>(false);
  const [questions, setQuestions] = useState<any[]>(initialQuestions);
  const [total, setTotal] = useState<number>(initialTotal);
  const [streamCounts, setStreamCounts] = useState<StreamCountsMap>(initialStreamCounts);
  const [topicCounts, setTopicCounts] = useState<Record<string, number>>(initialTopicCounts);

  // Answered-lock map keyed by problem._id (prevents score inflation on reload/filter)
  const [answeredMap, setAnsweredMap] = useState<Record<string, SavedMathAnswer>>({});

  // Speed Drill state
  const [isSpeedDrill, setIsSpeedDrill] = useState<boolean>(false);
  const [drillIndex, setDrillIndex] = useState<number>(0);
  const [drillSeconds, setDrillSeconds] = useState<number>(0);
  const [drillFinished, setDrillFinished] = useState<boolean>(false);
  const [drillSkippedIds, setDrillSkippedIds] = useState<Record<string, boolean>>({});

  // Guest inline save modal
  const [guestSavePayload, setGuestSavePayload] = useState<{
    id?: string;
    title: string;
    content: string;
    category?: string;
    stream?: string;
    tags?: string[];
  } | null>(null);

  const requestIdRef = useRef(0);
  const isFirstRenderRef = useRef(true);
  const drillSectionRef = useRef<HTMLDivElement | null>(null);

  const streamConfig: MathStreamConfig = MATH_STREAMS[activeStream];
  const currentTopics = useMemo(
    () => streamConfig.categories.flatMap((c) => c.topics),
    [streamConfig]
  );

  // Session stats strictly derived from answeredMap
  const sessionStats = useMemo(() => {
    const entries = Object.values(answeredMap);
    const solved = entries.length;
    const correct = entries.filter((e) => e.isCorrect).length;
    const accuracy = solved > 0 ? Math.round((correct / solved) * 100) : 0;
    return { solved, correct, accuracy };
  }, [answeredMap]);

  // Total inventory across all tracks
  const overallTotals = useMemo(() => {
    const qTotal =
      streamCounts.bank.total + streamCounts.bcs.total + streamCounts.primary_ntrca.total;
    const fTotal =
      streamCounts.bank.formulas +
      streamCounts.bcs.formulas +
      streamCounts.primary_ntrca.formulas;
    return { qTotal, fTotal };
  }, [streamCounts]);

  // Debounce search input (350ms)
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchInput.trim());
      setPage(1);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Speed drill timer
  useEffect(() => {
    if (!isSpeedDrill || drillFinished || activeMode !== 'drill' || questions.length === 0) {
      return;
    }
    const interval = setInterval(() => {
      setDrillSeconds((s) => s + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isSpeedDrill, drillFinished, activeMode, questions.length]);

  // Auto-complete pending save after guest returns from login
  useEffect(() => {
    if (!userEmail || typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    const pendingId = url.searchParams.get('pendingSave');
    if (!pendingId) return;

    const matched = questions.find((q) => q._id === pendingId);
    if (!matched) return;

    url.searchParams.delete('pendingSave');
    window.history.replaceState({}, '', url.toString());

    fetch('/api/user/notebook', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        userEmail,
        title: `[Math - ${matched.stream.toUpperCase()}] ${getMathTopicLabel(matched.stream, matched.topic)}`,
        itemType: 'rule',
        subject: 'math',
        category: matched.category,
        content: `${matched.question}\n\nউত্তর: ${matched.correctAnswer}\n\nসমাধান:\n${matched.detailedSolution}`,
        mnemonic: matched.shortcutSolution || '',
        tags: [matched.stream, ...(matched.examTags || [])],
        targetExam: matched.stream.toUpperCase(),
        priority: 'high',
      }),
    })
      .then((r) => r.json())
      .then((data) => {
        if (data.success) {
          toast.success('লগইনের পর প্রশ্নটি নোটবুকে সেভ হয়েছে!');
        }
      })
      .catch(() => {});
  }, [userEmail, questions]);

  // Race-safe question fetcher
  const fetchQuestions = useCallback(
    async (signal?: AbortSignal) => {
      if (activeMode === 'formulas') return;

      const reqId = ++requestIdRef.current;
      setLoading(true);
      try {
        const params = new URLSearchParams({
          stream: activeStream,
          topic: activeTopic,
          tier: activeMode === 'written' ? 'written' : 'preli_mcq',
          difficulty,
          examTag: selectedExamTag,
          search: debouncedSearch,
          page: page.toString(),
          limit: isSpeedDrill ? '10' : '8',
        });

        const res = await fetch(`/api/math/questions?${params.toString()}`, { signal });
        const data = await res.json();

        // Ignore stale response if a newer request was issued
        if (reqId !== requestIdRef.current) return;

        if (data.success) {
          setQuestions(data.questions || []);
          setTotal(data.total || 0);
          if (data.streamCounts) setStreamCounts(data.streamCounts);
          if (data.topicCounts) setTopicCounts(data.topicCounts);
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError' && reqId === requestIdRef.current) {
          toast.error('গণিত প্রশ্ন লোড করতে ব্যর্থ হয়েছে');
        }
      } finally {
        if (reqId === requestIdRef.current) {
          setLoading(false);
        }
      }
    },
    [
      activeStream,
      activeTopic,
      activeMode,
      difficulty,
      selectedExamTag,
      debouncedSearch,
      page,
      isSpeedDrill,
    ]
  );

  useEffect(() => {
    // Skip redundant initial fetch because SSR already hydrated bank + preli_mcq + page 1
    if (
      isFirstRenderRef.current &&
      activeStream === 'bank' &&
      activeMode === 'drill' &&
      activeTopic === 'all' &&
      selectedExamTag === 'all' &&
      difficulty === 'all' &&
      debouncedSearch === '' &&
      page === 1 &&
      !isSpeedDrill
    ) {
      isFirstRenderRef.current = false;
      return;
    }
    isFirstRenderRef.current = false;

    const controller = new AbortController();
    fetchQuestions(controller.signal);
    return () => controller.abort();
  }, [
    fetchQuestions,
    activeStream,
    activeMode,
    activeTopic,
    selectedExamTag,
    difficulty,
    debouncedSearch,
    page,
    isSpeedDrill,
  ]);

  const handleSelectStream = (newStream: 'bank' | 'bcs' | 'primary_ntrca') => {
    if (newStream === activeStream) return;
    // Clear previous track questions immediately so stale track content never flashes
    setQuestions([]);
    setTotal(0);
    setLoading(true);
    setActiveStream(newStream);
    setActiveTopic('all');
    setSelectedExamTag('all');
    setDifficulty('all');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
    setDrillIndex(0);
    setDrillFinished(false);
    setDrillSeconds(0);
    setDrillSkippedIds({});
  };

  const handleSwitchMode = (mode: 'drill' | 'written' | 'formulas') => {
    if (mode === activeMode) return;
    setActiveMode(mode);
    setPage(1);
    // Do not silently carry search text across mode tabs
    setSearchInput('');
    setDebouncedSearch('');
    if (mode !== 'drill') {
      setIsSpeedDrill(false);
    }
  };

  const handleResetFilters = () => {
    setActiveTopic('all');
    setSelectedExamTag('all');
    setDifficulty('all');
    setSearchInput('');
    setDebouncedSearch('');
    setPage(1);
  };

  const handleStartSpeedDrill = () => {
    setActiveMode('drill');
    setIsSpeedDrill(true);
    setDrillIndex(0);
    setDrillSeconds(0);
    setDrillFinished(false);
    setDrillSkippedIds({});
    // A restart must unlock every previously answered question.
    setAnsweredMap({});
    setPage(1);
    drillSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleAnswerAttempt = (problemId: string, selectedOption: string, isCorrect: boolean) => {
    setAnsweredMap((prev) => {
      if (prev[problemId]) return prev; // Already locked for this session
      return {
        ...prev,
        [problemId]: { selectedOption, isCorrect },
      };
    });
  };

  const handleSaveToNotebook = async (problem: any) => {
    const title = `[Math - ${problem.stream.toUpperCase()}] ${getMathTopicLabel(problem.stream, problem.topic)}`;
    const content = `${problem.question}\n\nউত্তর: ${problem.correctAnswer}\n\nসমাধান:\n${problem.detailedSolution}`;

    if (!userEmail) {
      setGuestSavePayload({
        id: problem._id,
        title,
        content,
        category: problem.category,
        stream: problem.stream,
        tags: [problem.stream, ...(problem.examTags || [])],
      });
      return;
    }

    try {
      const res = await fetch('/api/user/notebook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userEmail,
          title,
          itemType: 'rule',
          subject: 'math',
          category: problem.category,
          content,
          mnemonic: problem.shortcutSolution || '',
          tags: [problem.stream, ...(problem.examTags || [])],
          targetExam: problem.stream.toUpperCase(),
          priority: 'high',
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success('প্রশ্নটি প্রস্তুতি নোটবুকে সংরক্ষিত হয়েছে');
      } else {
        toast.error(data.error || 'সংরক্ষণ ব্যর্থ হয়েছে');
      }
    } catch {
      toast.error('নেটওয়ার্ক ত্রুটি');
    }
  };

  // Speed Drill Set (max 10)
  const drillSet = useMemo(() => questions.slice(0, 10), [questions]);
  const activeDrillProblem = drillSet[drillIndex];

  const drillSummary = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    const weakTopicsSet = new Set<string>();
    for (const q of drillSet) {
      const ans = answeredMap[q._id];
      if (ans) {
        if (ans.isCorrect) correct++;
        else {
          wrong++;
          weakTopicsSet.add(getMathTopicLabel(q.stream, q.topic));
        }
      } else if (drillSkippedIds[q._id]) {
        weakTopicsSet.add(getMathTopicLabel(q.stream, q.topic));
      }
    }
    const attempted = correct + wrong;
    const accuracy = attempted > 0 ? Math.round((correct / attempted) * 100) : 0;
    return {
      total: drillSet.length,
      correct,
      wrong,
      accuracy,
      weakTopics: Array.from(weakTopicsSet),
    };
  }, [drillSet, answeredMap, drillSkippedIds]);

  const activeTrackCounts = streamCounts[activeStream];
  const totalPages = Math.ceil(total / 8);

  return (
    <div className="min-h-screen bg-[#FFF9EE] text-[#1A2E2A] pt-4 pb-28 md:pb-16 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="text-xs text-stone-600 flex items-center gap-1.5">
          <Link href="/" className="hover:text-[#0B5A54] font-medium">
            হোম
          </Link>
          <span>/</span>
          <span className="text-[#1A2E2A] font-semibold">গণিত স্টুডিও</span>
        </nav>

        {/* Compact Hero */}
        <header className="bg-white border border-[#C5A880] rounded-2xl p-5 sm:p-6 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-2.5 py-0.5 rounded-full bg-[#FFF9EE] border border-[#C5A880] text-[#0B5A54] font-bold">
                  {toBanglaDigits(overallTotals.qTotal)}টি প্রশ্ন · {toBanglaDigits(overallTotals.fTotal)}টি সূত্র
                </span>
                <span className="text-stone-600 font-medium">
                  ক্যালকুলেটর ছাড়া দ্রুত সমাধান অনুশীলন
                </span>
              </div>

              <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1A2E2A] tracking-tight m-0 flex items-center gap-2.5">
                <CalculatorOutlined className="text-[#0B5A54]" />
                <span>ব্যাংক ও বিসিএস গণিত প্রস্তুতি</span>
              </h1>

              <p className="text-sm text-stone-700 max-w-2xl m-0 leading-relaxed">
                শর্টকাট কৌশল, ধাপভিত্তিক লিখিত সমাধান ও অধ্যায়ভিত্তিক সূত্র ভল্ট — ট্র্যাক বেছে সরাসরি ড্রিল শুরু করুন।
              </p>

              <div className="pt-1 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={handleStartSpeedDrill}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B5A54] text-[#FFF9EE] text-sm font-bold inline-flex items-center gap-2 hover:bg-[#0F766E] transition-colors cursor-pointer"
                >
                  <ThunderboltOutlined />
                  <span>আজকের ড্রিল শুরু করুন</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSwitchMode('formulas')}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FFF9EE] border border-[#C5A880] text-[#1A2E2A] text-sm font-bold inline-flex items-center gap-1.5 hover:border-[#0B5A54] transition-colors cursor-pointer"
                >
                  <CrownOutlined className="text-[#0B5A54]" />
                  <span>সূত্র ভল্ট ({toBanglaDigits(activeTrackCounts.formulas)})</span>
                </button>
              </div>
            </div>

            {/* Session Scoreboard (Derived strictly from answeredMap) */}
            <div className="flex items-center gap-3 bg-[#FFF9EE] border border-[#C5A880] p-3 rounded-xl shrink-0 self-start md:self-center">
              <div className="text-center px-2.5 border-r border-[#C5A880]/60">
                <span className="text-[11px] text-stone-600 block font-medium">সমাধান</span>
                <span className="text-lg font-extrabold text-[#1A2E2A] font-mono">
                  {toBanglaDigits(sessionStats.solved)}
                </span>
              </div>
              <div className="text-center px-2.5 border-r border-[#C5A880]/60">
                <span className="text-[11px] text-stone-600 block font-medium">সঠিক</span>
                <span className="text-lg font-extrabold text-[#0B5A54] font-mono">
                  {toBanglaDigits(sessionStats.correct)}
                </span>
              </div>
              <div className="text-center px-2.5">
                <span className="text-[11px] text-stone-600 block font-medium">সঠিকতা</span>
                <span className="text-lg font-extrabold text-[#1A2E2A] font-mono">
                  {toBanglaDigits(sessionStats.accuracy)}%
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Compact Segmented Track Selector */}
        <section aria-labelledby="track-heading">
          <h2 id="track-heading" className="sr-only">
            পরীক্ষার ট্র্যাক নির্বাচন
          </h2>
          <MathStreamSelector
            activeStream={activeStream}
            onSelectStream={handleSelectStream}
            streamCounts={streamCounts}
          />
        </section>

        {/* Mode Switcher Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-[#C5A880]/70 p-2 rounded-2xl">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleSwitchMode('drill')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                activeMode === 'drill'
                  ? 'bg-[#0B5A54] text-[#FFF9EE]'
                  : 'text-[#1A2E2A] hover:bg-[#FFF9EE]'
              }`}
            >
              <ThunderboltOutlined />
              <span>এমসিকিউ ড্রিল ({toBanglaDigits(activeTrackCounts.mcq)})</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchMode('written')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                activeMode === 'written'
                  ? 'bg-[#0B5A54] text-[#FFF9EE]'
                  : 'text-[#1A2E2A] hover:bg-[#FFF9EE]'
              }`}
            >
              <FileTextOutlined />
              <span>লিখিত স্টুডিও ({toBanglaDigits(activeTrackCounts.written)})</span>
            </button>

            <button
              type="button"
              onClick={() => handleSwitchMode('formulas')}
              className={`min-h-[44px] px-4 py-2 rounded-xl text-xs sm:text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                activeMode === 'formulas'
                  ? 'bg-[#0B5A54] text-[#FFF9EE]'
                  : 'text-[#1A2E2A] hover:bg-[#FFF9EE]'
              }`}
            >
              <CrownOutlined />
              <span>সূত্র ভল্ট ({toBanglaDigits(activeTrackCounts.formulas)})</span>
            </button>
          </div>

          {activeMode !== 'formulas' && (
            <button
              type="button"
              onClick={() => fetchQuestions()}
              className="min-h-[44px] px-3 rounded-xl text-xs font-semibold text-stone-700 hover:text-[#0B5A54] hover:bg-[#FFF9EE] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ReloadOutlined />
              <span>রিফ্রেশ</span>
            </button>
          )}
        </div>

        {/* Filters (Topic Dropdown + Exam + Difficulty + Search — no duplicate category chips) */}
        {activeMode !== 'formulas' && (
          <section
            aria-labelledby="filter-heading"
            className="bg-white border border-[#C5A880]/70 rounded-2xl p-4 space-y-3"
          >
            <h2 id="filter-heading" className="text-sm font-bold text-[#1A2E2A] m-0">
              টপিক ও পরীক্ষা অনুযায়ী ফিল্টার
            </h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {/* Native Readable Topic Dropdown */}
              <div>
                <label
                  htmlFor="math-topic-select"
                  className="text-xs font-semibold text-stone-700 block mb-1"
                >
                  টপিক নির্বাচন
                </label>
                <select
                  id="math-topic-select"
                  value={activeTopic}
                  onChange={(e) => {
                    setActiveTopic(e.target.value);
                    setPage(1);
                    setDrillIndex(0);
                    setDrillFinished(false);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#C5A880] text-sm font-medium text-[#1A2E2A] focus:outline-none focus:border-[#0B5A54]"
                >
                  <option value="all" className="bg-white text-[#1A2E2A]">
                    সকল টপিক ({toBanglaDigits(activeMode === 'written' ? activeTrackCounts.written : activeTrackCounts.mcq)})
                  </option>
                  {currentTopics.map((t) => {
                    const count = topicCounts[t.key] || 0;
                    if (count === 0) return null;
                    return (
                      <option key={t.key} value={t.key} className="bg-white text-[#1A2E2A]">
                        {t.labelBn} ({toBanglaDigits(count)})
                      </option>
                    );
                  })}
                </select>
              </div>

              {/* Native Readable Exam Filter */}
              <div>
                <label
                  htmlFor="math-exam-select"
                  className="text-xs font-semibold text-stone-700 block mb-1"
                >
                  পরীক্ষা ফিল্টার
                </label>
                <select
                  id="math-exam-select"
                  value={selectedExamTag}
                  onChange={(e) => {
                    setSelectedExamTag(e.target.value);
                    setPage(1);
                    setDrillIndex(0);
                    setDrillFinished(false);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#C5A880] text-sm font-medium text-[#1A2E2A] focus:outline-none focus:border-[#0B5A54]"
                >
                  {streamConfig.quickFilterExams.map((exam, idx) => (
                    <option
                      key={idx}
                      value={idx === 0 ? 'all' : exam}
                      className="bg-white text-[#1A2E2A]"
                    >
                      {exam}
                    </option>
                  ))}
                </select>
              </div>

              {/* Native Readable Difficulty Filter */}
              <div>
                <label
                  htmlFor="math-difficulty-select"
                  className="text-xs font-semibold text-stone-700 block mb-1"
                >
                  কঠিনতার স্তর
                </label>
                <select
                  id="math-difficulty-select"
                  value={difficulty}
                  onChange={(e) => {
                    setDifficulty(e.target.value);
                    setPage(1);
                    setDrillIndex(0);
                    setDrillFinished(false);
                  }}
                  className="w-full min-h-[44px] px-3 py-2 rounded-xl bg-white border border-[#C5A880] text-sm font-medium text-[#1A2E2A] focus:outline-none focus:border-[#0B5A54]"
                >
                  <option value="all" className="bg-white text-[#1A2E2A]">
                    সব স্তর
                  </option>
                  <option value="easy" className="bg-white text-[#1A2E2A]">
                    সহজ
                  </option>
                  <option value="medium" className="bg-white text-[#1A2E2A]">
                    মধ্যম
                  </option>
                  <option value="hard" className="bg-white text-[#1A2E2A]">
                    কঠিন
                  </option>
                </select>
              </div>

              {/* Debounced Search Input */}
              <div>
                <label
                  htmlFor="math-search-input"
                  className="text-xs font-semibold text-stone-700 block mb-1"
                >
                  প্রশ্ন অনুসন্ধান
                </label>
                <div className="relative">
                  <SearchOutlined className="absolute left-3 top-1/2 -translate-y-1/2 text-stone-500" />
                  <input
                    id="math-search-input"
                    type="text"
                    value={searchInput}
                    onChange={(e) => setSearchInput(e.target.value)}
                    placeholder="অঙ্ক বা কীওয়ার্ড..."
                    className="w-full min-h-[44px] pl-9 pr-3 py-2 rounded-xl bg-white border border-[#C5A880] text-sm text-[#1A2E2A] placeholder:text-stone-500 focus:outline-none focus:border-[#0B5A54]"
                  />
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Main Workspace */}
        <section ref={drillSectionRef} id="math-drill-workspace" aria-labelledby="workspace-heading">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 id="workspace-heading" className="text-lg font-extrabold text-[#1A2E2A] m-0">
              {activeMode === 'formulas'
                ? `${streamConfig.titleBn} — সূত্র ভল্ট`
                : activeMode === 'written'
                ? `${streamConfig.titleBn} — লিখিত সমাধান`
                : isSpeedDrill
                ? `${streamConfig.titleBn} — স্পিড ড্রিল সেশন`
                : `${streamConfig.titleBn} — এমসিকিউ অনুশীলন`}
            </h2>

            {activeMode === 'drill' && questions.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (isSpeedDrill) {
                      setIsSpeedDrill(false);
                    } else {
                      handleStartSpeedDrill();
                    }
                  }}
                  className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white border border-[#C5A880] text-xs font-bold text-[#0B5A54] hover:bg-[#0B5A54] hover:text-[#FFF9EE] transition-colors cursor-pointer"
                >
                  {isSpeedDrill ? 'সব প্রশ্ন একসাথে দেখুন' : 'স্পিড ড্রিল মোডে যান'}
                </button>
              </div>
            )}
          </div>

          {activeMode === 'formulas' ? (
            <MathFormulaSheet
              stream={activeStream}
              selectedTopic={activeTopic}
              onSelectTopicForDrill={(topic) => {
                setActiveTopic(topic);
                setActiveMode('drill');
                setPage(1);
                setDrillIndex(0);
                setDrillFinished(false);
              }}
              onRequestGuestSave={(payload) => setGuestSavePayload(payload)}
            />
          ) : loading ? (
            <div className="space-y-4">
              <div className="h-56 rounded-2xl bg-white border border-[#C5A880]/60 animate-pulse" />
              <div className="h-56 rounded-2xl bg-white border border-[#C5A880]/60 animate-pulse" />
            </div>
          ) : activeMode === 'written' ? (
            <MathWrittenViewer
              problems={questions}
              userEmail={userEmail}
              onSaveToNotebook={handleSaveToNotebook}
              onResetFilters={handleResetFilters}
            />
          ) : questions.length === 0 ? (
            <div className="text-center py-12 px-4 bg-white border border-[#C5A880]/70 rounded-2xl">
              <CalculatorOutlined className="text-4xl text-stone-400 mb-3" />
              <h3 className="text-[#1A2E2A] font-bold text-base mb-1">
                কোন গণিত প্রশ্ন পাওয়া যায়নি
              </h3>
              <p className="text-stone-600 text-xs mb-4">
                ফিল্টার পরিবর্তন করুন অথবা রিসেট করে সব প্রশ্ন দেখুন।
              </p>
              <button
                type="button"
                onClick={handleResetFilters}
                className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B5A54] text-[#FFF9EE] text-sm font-bold hover:bg-[#0F766E] transition-colors cursor-pointer"
              >
                সকল ফিল্টার রিসেট করুন
              </button>
            </div>
          ) : isSpeedDrill ? (
            drillFinished ? (
              /* Speed Drill Finish Summary */
              <div className="bg-white border border-[#C5A880] rounded-2xl p-6 shadow-sm space-y-5">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#FFF9EE] border border-[#C5A880] flex items-center justify-center text-[#0B5A54] text-2xl">
                    <TrophyOutlined />
                  </div>
                  <div>
                    <h3 className="text-xl font-extrabold text-[#1A2E2A] m-0">
                      স্পিড ড্রিল সম্পন্ন হয়েছে!
                    </h3>
                    <p className="text-xs text-stone-600 m-0 mt-0.5">
                      মোট সময়: {formatSecondsBn(drillSeconds)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-[#FFF9EE] border border-[#C5A880]/70 rounded-xl p-3 text-center">
                    <span className="text-xs text-stone-600 block">স্কোর</span>
                    <span className="text-xl font-extrabold text-[#0B5A54]">
                      {toBanglaDigits(drillSummary.correct)}/{toBanglaDigits(drillSummary.total)}
                    </span>
                  </div>
                  <div className="bg-[#FFF9EE] border border-[#C5A880]/70 rounded-xl p-3 text-center">
                    <span className="text-xs text-stone-600 block">সঠিকতা</span>
                    <span className="text-xl font-extrabold text-[#1A2E2A]">
                      {toBanglaDigits(drillSummary.accuracy)}%
                    </span>
                  </div>
                  <div className="bg-[#FFF9EE] border border-[#C5A880]/70 rounded-xl p-3 text-center">
                    <span className="text-xs text-stone-600 block">সময়</span>
                    <span className="text-xl font-extrabold text-[#1A2E2A] font-mono">
                      {formatSecondsBn(drillSeconds)}
                    </span>
                  </div>
                </div>

                {drillSummary.weakTopics.length > 0 && (
                  <div className="bg-[#FFF9EE] border border-[#C5A880]/70 rounded-xl p-3.5">
                    <p className="text-xs font-bold text-[#1A2E2A] mb-1.5">
                      আরও অনুশীলন প্রয়োজন এমন টপিক:
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {drillSummary.weakTopics.map((wt) => (
                        <span
                          key={wt}
                          className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-white border border-[#C5A880] text-[#1A2E2A]"
                        >
                          {wt}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={handleStartSpeedDrill}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B5A54] text-[#FFF9EE] text-sm font-bold cursor-pointer"
                  >
                    আবার চেষ্টা করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const availableKeys = currentTopics
                        .map((t) => t.key)
                        .filter((k) => (topicCounts[k] || 0) > 0);
                      if (availableKeys.length > 0) {
                        const idx = availableKeys.indexOf(activeTopic);
                        const nextKey = availableKeys[(idx + 1) % availableKeys.length];
                        setActiveTopic(nextKey);
                      }
                      setDrillIndex(0);
                      setDrillSeconds(0);
                      setDrillFinished(false);
                    }}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#FFF9EE] border border-[#C5A880] text-[#1A2E2A] text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <span>পরবর্তী টপিক</span>
                    <ArrowRightOutlined />
                  </button>
                </div>
              </div>
            ) : activeDrillProblem ? (
              /* Active Speed Drill Question */
              <div className="space-y-4">
                <div className="bg-white border border-[#C5A880] rounded-2xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-extrabold text-[#0B5A54]">
                      প্রশ্ন {toBanglaDigits(drillIndex + 1)}/{toBanglaDigits(drillSet.length)}
                    </span>
                    <div className="w-28 sm:w-40 h-2 bg-stone-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#0B5A54] transition-all"
                        style={{
                          width: `${Math.round(((drillIndex + 1) / drillSet.length) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 text-sm font-mono font-bold text-[#1A2E2A]">
                    <ClockCircleOutlined className="text-[#0B5A54]" />
                    <span>{formatSecondsBn(drillSeconds)}</span>
                  </div>
                </div>

                <MathCard
                  key={activeDrillProblem._id}
                  problem={activeDrillProblem}
                  userEmail={userEmail}
                  savedAnswer={answeredMap[activeDrillProblem._id]}
                  onAnswerAttempt={handleAnswerAttempt}
                  onSaveToNotebook={handleSaveToNotebook}
                  questionNumber={drillIndex + 1}
                />

                <div className="flex flex-wrap items-center justify-between gap-3 pr-16 sm:pr-0">
                  <button
                    type="button"
                    onClick={() => {
                      setDrillSkippedIds((prev) => ({
                        ...prev,
                        [activeDrillProblem._id]: true,
                      }));
                      if (drillIndex + 1 < drillSet.length) {
                        setDrillIndex((i) => i + 1);
                      } else {
                        setDrillFinished(true);
                      }
                    }}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#C5A880] text-sm font-semibold text-stone-700 hover:bg-[#FFF9EE] cursor-pointer"
                  >
                    এড়িয়ে যান (Skip)
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (drillIndex + 1 < drillSet.length) {
                        setDrillIndex((i) => i + 1);
                      } else {
                        setDrillFinished(true);
                      }
                    }}
                    className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B5A54] text-[#FFF9EE] text-sm font-bold inline-flex items-center gap-2 hover:bg-[#0F766E] cursor-pointer"
                  >
                    <span>
                      {drillIndex + 1 < drillSet.length ? 'পরবর্তী প্রশ্ন' : 'ফলাফল দেখুন'}
                    </span>
                    <ArrowRightOutlined />
                  </button>
                </div>
              </div>
            ) : null
          ) : (
            /* Browse / List Mode */
            <div className="space-y-4">
              {questions.map((problem, idx) => (
                <MathCard
                  key={problem._id}
                  problem={problem}
                  userEmail={userEmail}
                  savedAnswer={answeredMap[problem._id]}
                  onAnswerAttempt={handleAnswerAttempt}
                  onSaveToNotebook={handleSaveToNotebook}
                  questionNumber={(page - 1) * 8 + idx + 1}
                />
              ))}

              {totalPages > 1 && (
                <div className="flex items-center justify-center gap-2 pt-2">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#C5A880] text-sm font-semibold text-[#1A2E2A] disabled:opacity-40 cursor-pointer"
                  >
                    আগের পাতা
                  </button>
                  <span className="text-sm font-bold text-[#1A2E2A] px-2">
                    {toBanglaDigits(page)} / {toBanglaDigits(totalPages)}
                  </span>
                  <button
                    type="button"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="min-h-[44px] px-4 py-2 rounded-xl bg-white border border-[#C5A880] text-sm font-semibold text-[#1A2E2A] disabled:opacity-40 cursor-pointer"
                  >
                    পরের পাতা
                  </button>
                </div>
              )}
            </div>
          )}
        </section>

        {/* Internal Links Footer Block */}
        <section
          aria-labelledby="math-next-steps"
          className="bg-white border border-[#C5A880]/70 rounded-2xl p-5 space-y-3"
        >
          <h2 id="math-next-steps" className="text-base font-extrabold text-[#1A2E2A] m-0">
            গণিত প্রস্তুতির পরবর্তী ধাপ
          </h2>
          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/daily-10"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#0B5A54] text-[#FFF9EE] text-xs sm:text-sm font-bold inline-flex items-center gap-1.5"
            >
              আজকের ১০ প্রশ্ন
            </Link>
            <Link
              href="/concept-lab"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FFF9EE] border border-[#C5A880] text-[#1A2E2A] text-xs sm:text-sm font-bold inline-flex items-center"
            >
              কনসেপ্ট ল্যাব
            </Link>
            <Link
              href="/prepare"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FFF9EE] border border-[#C5A880] text-[#1A2E2A] text-xs sm:text-sm font-bold inline-flex items-center"
            >
              বিষয়ভিত্তিক নোট ও সিলেবাস
            </Link>
            <Link
              href="/question-bank"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FFF9EE] border border-[#C5A880] text-[#1A2E2A] text-xs sm:text-sm font-bold inline-flex items-center"
            >
              বিগত প্রশ্নব্যাংক
            </Link>
            <Link
              href="/circulars"
              className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FFF9EE] border border-[#C5A880] text-[#1A2E2A] text-xs sm:text-sm font-bold inline-flex items-center"
            >
              চাকরির সার্কুলার
            </Link>
          </div>
        </section>
      </div>

      {/* Inline Guest Save Modal (no full redirect, preserves exact scroll & question) */}
      {guestSavePayload && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="guest-save-title"
          className="fixed inset-0 z-50 bg-black/45 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-[#C5A880] rounded-2xl max-w-md w-full p-5 shadow-xl space-y-4">
            <div className="flex items-start justify-between gap-2">
              <h3 id="guest-save-title" className="text-lg font-extrabold text-[#1A2E2A] m-0">
                নোটবুকে সেভ করতে লগইন করুন
              </h3>
              <button
                type="button"
                aria-label="বন্ধ করুন"
                onClick={() => setGuestSavePayload(null)}
                className="min-h-[36px] min-w-[36px] rounded-lg flex items-center justify-center text-stone-600 hover:bg-stone-100 cursor-pointer"
              >
                <CloseOutlined />
              </button>
            </div>
            <p className="text-sm text-stone-700 leading-relaxed m-0">
              সব প্রশ্ন ও ড্রিল লগইন ছাড়াই অনুশীলন করতে পারবেন। শুধু নোটবুকে সেভ করে সব ডিভাইসে রাখতে চাইলে একবার লগইন করুন।
            </p>
            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setGuestSavePayload(null)}
                className="min-h-[44px] px-4 py-2 rounded-xl bg-[#FFF9EE] border border-[#C5A880] text-sm font-bold text-[#1A2E2A] cursor-pointer"
              >
                পরে সেভ করব
              </button>
              <Link
                href={`/login?callbackUrl=${encodeURIComponent(
                  guestSavePayload.id ? `/math?pendingSave=${guestSavePayload.id}` : '/math'
                )}`}
                className="min-h-[44px] px-5 py-2 rounded-xl bg-[#0B5A54] text-[#FFF9EE] text-sm font-bold inline-flex items-center"
              >
                লগইন করে সেভ করুন
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
