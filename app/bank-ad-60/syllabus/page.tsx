'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  Search,
  Star,
  FileEdit,
  Flame,
  ChevronDown,
  ChevronUp,
  Check,
  ListChecks,
  RotateCcw,
  AlertTriangle,
  RefreshCw,
  BookOpenCheck,
} from 'lucide-react';
import { toast } from 'sonner';
import { toBnDigits } from '@/lib/bn-digits';

interface SyllabusTopic {
  _id: string;
  topicId: string;
  subject: string;
  subCategory: string;
  topicName: string;
  priorityTier: 'Tier 1' | 'Tier 2' | 'Tier 3';
  appearanceRate?: string;
  recurringTypes?: string;
  subTopics?: string[];
  status: 'Not Started' | 'Concept Done' | '50+ MCQs Done' | 'Revised / Mastered';
  accuracy: number;
  shortNotes: string;
  lastMinFlag: boolean;
  lastRevised: string;
}

const STATUS_OPTIONS: Array<{
  value: SyllabusTopic['status'];
  label: string;
  activeClass: string;
}> = [
  {
    value: 'Not Started',
    label: 'বাকি',
    activeClass: 'bg-slate-100 text-ink border-slate-300',
  },
  {
    value: 'Concept Done',
    label: 'কনসেপ্ট',
    activeClass: 'bg-amber-50 text-amber-800 border-amber-300',
  },
  {
    value: '50+ MCQs Done',
    label: '৫০+ MCQ',
    activeClass: 'bg-sky-50 text-sky-700 border-sky-300',
  },
  {
    value: 'Revised / Mastered',
    label: 'মাস্টার্ড',
    activeClass: 'bg-emerald-50 text-success border-emerald-300',
  },
];

const SUBJECT_ORDER = [
  'Math',
  'Bangla',
  'English',
  'Analytical',
  'Banking & GK',
  'ICT',
  'Written',
];

export default function BankAdSyllabusPage() {
  const [topics, setTopics] = useState<SyllabusTopic[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [selectedTier, setSelectedTier] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showLastMinOnly, setShowLastMinOnly] = useState<boolean>(false);
  const [showTier1Only, setShowTier1Only] = useState<boolean>(false);

  // Expanded subtopics accordion
  const [expandedTopicIds, setExpandedTopicIds] = useState<Set<string>>(new Set());

  // Notes editor
  const [editingTopicId, setEditingTopicId] = useState<string | null>(null);
  const [editingNotes, setEditingNotes] = useState<string>('');
  const [savingNotes, setSavingNotes] = useState<boolean>(false);

  const fetchTopics = async () => {
    setLoadError(null);
    try {
      const res = await fetch('/api/bank-ad/syllabus', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setLoadError(data?.error || 'সিলেবাস লোড করতে সমস্যা হয়েছে');
        return;
      }
      setTopics(data.topics || []);
    } catch {
      setLoadError('সার্ভারের সাথে সংযোগ করা যায়নি');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTopics();
  }, []);

  const handleUpdateTopic = async (
    topicId: string,
    updates: {
      status?: string;
      accuracy?: number;
      shortNotes?: string;
      lastMinFlag?: boolean;
    }
  ) => {
    const prevTopics = topics;
    setTopics((prev) =>
      prev.map((t) => (t.topicId === topicId ? { ...t, ...(updates as Partial<SyllabusTopic>) } : t))
    );

    try {
      const res = await fetch('/api/bank-ad/syllabus/progress', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicId, ...updates }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast.error(err.error || 'সংরক্ষণ ব্যর্থ হয়েছে (লগইন প্রয়োজন হতে পারে)');
        setTopics(prevTopics);
      } else {
        window.dispatchEvent(new Event('bank-ad-updated'));
      }
    } catch {
      toast.error('সংরক্ষণ ব্যর্থ হয়েছে');
      setTopics(prevTopics);
    }
  };

  const toggleExpand = (topicId: string) => {
    setExpandedTopicIds((prev) => {
      const next = new Set(prev);
      if (next.has(topicId)) next.delete(topicId);
      else next.add(topicId);
      return next;
    });
  };

  const resetFilters = () => {
    setSelectedSubject('All');
    setSelectedTier('All');
    setSelectedStatus('All');
    setSearchQuery('');
    setShowLastMinOnly(false);
    setShowTier1Only(false);
  };

  const hasActiveFilters =
    selectedSubject !== 'All' ||
    selectedTier !== 'All' ||
    selectedStatus !== 'All' ||
    searchQuery.trim() !== '' ||
    showLastMinOnly ||
    showTier1Only;

  const subjectCounts = useMemo(() => {
    const map: Record<string, { total: number; mastered: number }> = {};
    for (const t of topics) {
      if (!map[t.subject]) map[t.subject] = { total: 0, mastered: 0 };
      map[t.subject].total += 1;
      if (t.status === 'Revised / Mastered') map[t.subject].mastered += 1;
    }
    return SUBJECT_ORDER.filter((s) => map[s]).map((s) => ({
      subject: s,
      ...map[s],
    }));
  }, [topics]);

  const filteredTopics = useMemo(() => {
    return topics.filter((t) => {
      if (selectedSubject !== 'All' && t.subject !== selectedSubject) return false;
      if (selectedTier !== 'All' && t.priorityTier !== selectedTier) return false;
      if (showTier1Only && t.priorityTier !== 'Tier 1') return false;
      if (selectedStatus !== 'All' && t.status !== selectedStatus) return false;
      if (showLastMinOnly && !t.lastMinFlag) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const inName = t.topicName.toLowerCase().includes(q);
        const inSub = (t.subCategory || '').toLowerCase().includes(q);
        const inId = t.topicId.toLowerCase().includes(q);
        const inNotes = (t.shortNotes || '').toLowerCase().includes(q);
        const inRecurring = (t.recurringTypes || '').toLowerCase().includes(q);
        if (!inName && !inSub && !inId && !inNotes && !inRecurring) return false;
      }
      return true;
    });
  }, [topics, selectedSubject, selectedTier, showTier1Only, selectedStatus, showLastMinOnly, searchQuery]);

  const stats = useMemo(() => {
    const total = topics.length;
    const mastered = topics.filter((t) => t.status === 'Revised / Mastered').length;
    const inProgress = topics.filter(
      (t) => t.status === 'Concept Done' || t.status === '50+ MCQs Done'
    ).length;
    const flagged = topics.filter((t) => t.lastMinFlag).length;
    const tier1Count = topics.filter((t) => t.priorityTier === 'Tier 1').length;
    return {
      total,
      mastered,
      inProgress,
      percent: total > 0 ? Math.round((mastered / total) * 100) : 0,
      flagged,
      tier1Count,
    };
  }, [topics]);

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-44 rounded-3xl bg-cream border border-line" />
        <div className="h-12 rounded-2xl bg-white border border-line" />
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-white border border-line" />
          ))}
        </div>
      </div>
    );
  }

  if (loadError && topics.length === 0) {
    return (
      <div className="bg-white border border-line rounded-3xl p-8 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-warning-text mx-auto" />
        <div className="space-y-1">
          <h3 className="text-base font-bold text-ink">সিলেবাস লোড করা যায়নি</h3>
          <p className="text-xs text-muted">{loadError}</p>
        </div>
        <button
          onClick={() => {
            setLoading(true);
            fetchTopics();
          }}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark transition"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>আবার চেষ্টা করুন</span>
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 animate-in fade-in">
      {/* Hero + Overall Mastery Card */}
      <div className="bg-cream border border-line rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-line text-primary text-xs font-bold">
                <BookOpenCheck className="w-3.5 h-3.5" />
                <span>{toBnDigits(stats.total)} টপিক</span>
              </span>
              <span className="text-xs font-semibold text-muted">
                মাস্টার্ড: <strong className="text-ink">{toBnDigits(stats.mastered)}</strong> • চলমান:{' '}
                <strong className="text-ink">{toBnDigits(stats.inProgress)}</strong>
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-ink tracking-tight">
              মাস্টার সিলেবাস ও ৮০/২০ প্রায়োরিটি
            </h2>
            <p className="text-xs sm:text-sm text-muted">
              বিগত বছরের প্রশ্নের ফ্রিকোয়েন্সি, সাব-টপিক চেকলিস্ট এবং এক ক্লিকে প্রগ্রেস ট্র্যাকিং।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
            <button
              onClick={() => {
                setShowTier1Only(!showTier1Only);
                if (!showTier1Only) setShowLastMinOnly(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition border ${
                showTier1Only
                  ? 'bg-danger text-white border-danger shadow-sm'
                  : 'bg-white text-danger border-rose-200 hover:bg-rose-50'
              }`}
            >
              <Flame className="w-3.5 h-3.5" />
              <span>৮০/২০ Tier 1 ({toBnDigits(stats.tier1Count)})</span>
            </button>

            <button
              onClick={() => {
                setShowLastMinOnly(!showLastMinOnly);
                if (!showLastMinOnly) setShowTier1Only(false);
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition border ${
                showLastMinOnly
                  ? 'bg-amber-500 text-white border-amber-500 shadow-sm'
                  : 'bg-white text-amber-800 border-amber-200 hover:bg-amber-50'
              }`}
            >
              <Star
                className={`w-3.5 h-3.5 ${
                  showLastMinOnly ? 'fill-white' : 'fill-amber-400 text-amber-500'
                }`}
              />
              <span>ক্র্যাম শিট ({toBnDigits(stats.flagged)})</span>
            </button>
          </div>
        </div>

        {/* Mastery Progress Bar */}
        <div className="bg-white border border-line rounded-2xl p-3.5 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-ink">সামগ্রিক সিলেবাস মাস্টারি</span>
            <span className="font-black text-primary">{toBnDigits(stats.percent)}%</span>
          </div>
          <div className="w-full h-2.5 bg-slate-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-primary rounded-full transition-all duration-500"
              style={{ width: `${Math.max(stats.percent, 2)}%` }}
            />
          </div>
        </div>
      </div>

      {/* Subject Quick Pill Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
        <button
          onClick={() => setSelectedSubject('All')}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition ${
            selectedSubject === 'All'
              ? 'bg-primary text-white border-primary shadow-sm'
              : 'bg-white text-ink border-line hover:bg-cream'
          }`}
        >
          সব বিষয় ({toBnDigits(stats.total)})
        </button>
        {subjectCounts.map((s) => {
          const active = selectedSubject === s.subject;
          return (
            <button
              key={s.subject}
              onClick={() => setSelectedSubject(s.subject)}
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap border transition flex items-center gap-1.5 ${
                active
                  ? 'bg-primary text-white border-primary shadow-sm'
                  : 'bg-white text-ink border-line hover:bg-cream'
              }`}
            >
              <span>{s.subject}</span>
              <span
                className={`text-[10px] px-1.5 py-0.5 rounded-md font-bold ${
                  active ? 'bg-white/20 text-white' : 'bg-cream text-muted'
                }`}
              >
                {toBnDigits(s.mastered)}/{toBnDigits(s.total)}
              </span>
            </button>
          );
        })}
      </div>

      {/* Search & Secondary Filters */}
      <div className="bg-white border border-line rounded-2xl p-3.5 sm:p-4 space-y-3 shadow-sm">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted" />
            <input
              type="text"
              placeholder="টপিক, সূত্র বা কোড খুঁজুন…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-cream/40 border border-line rounded-xl pl-9 pr-3 py-2 text-xs text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
          </div>

          <select
            value={selectedTier}
            onChange={(e) => setSelectedTier(e.target.value)}
            className="bg-cream/40 border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary font-medium"
          >
            <option value="All">সকল প্রায়োরিটি টিয়ার</option>
            <option value="Tier 1">Tier 1: ৫৫% সময় (কোর)</option>
            <option value="Tier 2">Tier 2: ৩০% সময় (হাই-ROI)</option>
            <option value="Tier 3">Tier 3: ১৫% সময় (সিলেক্টিভ)</option>
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="bg-cream/40 border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary font-medium"
          >
            <option value="All">সকল স্ট্যাটাস</option>
            <option value="Revised / Mastered">মাস্টার্ড (Mastered)</option>
            <option value="50+ MCQs Done">৫০+ MCQ সম্পন্ন</option>
            <option value="Concept Done">কনসেপ্ট সম্পন্ন</option>
            <option value="Not Started">বাকি (Not Started)</option>
          </select>
        </div>

        <div className="flex items-center justify-between text-xs text-muted pt-1">
          <span>
            দেখানো হচ্ছে <strong className="text-ink">{toBnDigits(filteredTopics.length)}</strong>টি টপিক
          </span>
          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-primary hover:text-primary-dark font-semibold"
            >
              <RotateCcw className="w-3 h-3" />
              <span>ফিল্টার রিসেট</span>
            </button>
          )}
        </div>
      </div>

      {/* Topic Cards */}
      {filteredTopics.length === 0 ? (
        <div className="bg-white border border-line rounded-3xl p-10 text-center space-y-3 shadow-sm">
          <p className="text-sm font-bold text-ink">কোনো টপিক পাওয়া যায়নি</p>
          <p className="text-xs text-muted">আপনার সার্চ বা ফিল্টারের সাথে কোনো টপিক মেলেনি।</p>
          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark transition"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>সব টপিক দেখুন</span>
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {filteredTopics.map((topic) => {
            const isMastered = topic.status === 'Revised / Mastered';
            const isExpanded = expandedTopicIds.has(topic.topicId);
            const hasSubtopics = topic.subTopics && topic.subTopics.length > 0;

            return (
              <div
                key={topic.topicId}
                className={`bg-white border rounded-2xl p-4 sm:p-5 transition-all space-y-3 shadow-sm ${
                  isMastered
                    ? 'border-emerald-200 bg-emerald-50/20'
                    : topic.lastMinFlag
                    ? 'border-amber-300 bg-amber-50/30'
                    : 'border-line hover:border-primary/40'
                }`}
              >
                {/* Top Row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-mono text-muted bg-cream px-1.5 py-0.5 rounded border border-line">
                        {topic.topicId}
                      </span>
                      <span className="text-[11px] font-bold text-ink px-2 py-0.5 rounded-md bg-cream border border-line">
                        {topic.subject}
                      </span>
                      {topic.subCategory && (
                        <span className="text-[11px] text-muted">• {topic.subCategory}</span>
                      )}
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                          topic.priorityTier === 'Tier 1'
                            ? 'bg-rose-50 text-danger border-rose-200'
                            : topic.priorityTier === 'Tier 2'
                            ? 'bg-sky-50 text-sky-700 border-sky-200'
                            : 'bg-slate-100 text-muted border-line'
                        }`}
                      >
                        {topic.priorityTier}
                      </span>
                      {topic.appearanceRate && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-primary-tint text-primary border border-teal-200">
                          {topic.appearanceRate} প্রশ্ন রেট
                        </span>
                      )}
                    </div>

                    <h3 className="text-sm sm:text-base font-bold text-ink leading-snug">
                      {topic.topicName}
                    </h3>
                  </div>

                  {/* Star Button */}
                  <button
                    onClick={() =>
                      handleUpdateTopic(topic.topicId, { lastMinFlag: !topic.lastMinFlag })
                    }
                    className="p-1.5 rounded-lg hover:bg-amber-50 transition flex-shrink-0"
                    title="লাস্ট-মিনিট ক্র্যাম শিটে যোগ করুন"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        topic.lastMinFlag
                          ? 'text-amber-500 fill-amber-400'
                          : 'text-slate-300 hover:text-amber-500'
                      }`}
                    />
                  </button>
                </div>

                {/* Recurring Types */}
                {topic.recurringTypes && (
                  <p className="text-xs text-muted leading-relaxed bg-cream/70 p-2.5 rounded-xl border border-line">
                    <strong className="text-primary font-semibold">পরীক্ষায় আসার ধরন:</strong>{' '}
                    {topic.recurringTypes}
                  </p>
                )}

                {/* Expandable Sub-topics */}
                {hasSubtopics && (
                  <div className="space-y-2">
                    <button
                      onClick={() => toggleExpand(topic.topicId)}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:text-primary-dark transition"
                    >
                      <ListChecks className="w-3.5 h-3.5" />
                      <span>
                        {isExpanded
                          ? 'সাব-টপিক লুকান'
                          : `সাব-টপিক চেকলিস্ট (${toBnDigits(topic.subTopics!.length)}টি)`}
                      </span>
                      {isExpanded ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="p-3 bg-cream/50 rounded-xl border border-line grid grid-cols-1 sm:grid-cols-2 gap-1.5 animate-in fade-in">
                        {topic.subTopics!.map((sub, idx) => (
                          <div key={idx} className="flex items-start gap-2 text-xs text-ink">
                            <Check className="w-3.5 h-3.5 text-success flex-shrink-0 mt-0.5" />
                            <span>{sub}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Bottom Interactive Controls */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-line text-xs">
                  {/* Segmented Status Pills */}
                  <div className="flex flex-wrap items-center gap-1">
                    {STATUS_OPTIONS.map((opt) => {
                      const active = topic.status === opt.value;
                      return (
                        <button
                          key={opt.value}
                          onClick={() =>
                            handleUpdateTopic(topic.topicId, { status: opt.value })
                          }
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                            active
                              ? opt.activeClass
                              : 'bg-white text-muted border-line hover:bg-cream'
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    {/* Accuracy % */}
                    <div className="inline-flex items-center gap-1 bg-cream/60 px-2.5 py-1 rounded-lg border border-line">
                      <span className="text-[11px] text-muted">অ্যাকুরেসি:</span>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        defaultValue={topic.accuracy || ''}
                        placeholder="—"
                        onBlur={(e) => {
                          const val = Number(e.target.value);
                          if (!isNaN(val)) handleUpdateTopic(topic.topicId, { accuracy: val });
                        }}
                        className="w-8 bg-transparent text-xs text-ink text-center focus:outline-none font-bold"
                      />
                      <span className="text-[11px] text-muted">%</span>
                    </div>

                    {/* Notes button */}
                    <button
                      onClick={() => {
                        setEditingTopicId(editingTopicId === topic.topicId ? null : topic.topicId);
                        setEditingNotes(topic.shortNotes || '');
                      }}
                      className={`px-2.5 py-1 rounded-lg border flex items-center gap-1 transition text-[11px] ${
                        topic.shortNotes
                          ? 'bg-amber-50 text-amber-800 border-amber-200 font-semibold'
                          : 'bg-white text-muted hover:text-ink border-line hover:bg-cream'
                      }`}
                    >
                      <FileEdit className="w-3.5 h-3.5" />
                      <span>{topic.shortNotes ? 'সূত্র / নোট' : '+ নোট'}</span>
                    </button>
                  </div>
                </div>

                {/* Formula Notes Editor */}
                {editingTopicId === topic.topicId && (
                  <div className="p-3 bg-cream/60 border border-line rounded-xl space-y-2 animate-in fade-in">
                    <textarea
                      rows={2}
                      value={editingNotes}
                      onChange={(e) => setEditingNotes(e.target.value)}
                      placeholder="শর্টকাট সূত্র বা রিভিশন পয়েন্ট লিখে রাখুন…"
                      className="w-full bg-white border border-line rounded-lg p-2.5 text-xs text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                    />
                    <div className="flex justify-end gap-2">
                      <button
                        onClick={() => setEditingTopicId(null)}
                        className="px-3 py-1 text-xs text-muted hover:text-ink"
                      >
                        বাতিল
                      </button>
                      <button
                        onClick={async () => {
                          setSavingNotes(true);
                          await handleUpdateTopic(topic.topicId, { shortNotes: editingNotes });
                          setSavingNotes(false);
                          setEditingTopicId(null);
                          toast.success('নোট সংরক্ষিত হয়েছে');
                        }}
                        disabled={savingNotes}
                        className="px-3.5 py-1 bg-primary hover:bg-primary-dark text-white rounded-lg text-xs font-semibold transition"
                      >
                        সেভ করুন
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
