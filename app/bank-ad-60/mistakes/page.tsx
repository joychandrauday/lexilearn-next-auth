'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  AlertTriangle,
  Plus,
  Search,
  CheckCircle2,
  Trash2,
  X,
  Flame,
  RotateCcw,
  RefreshCw,
  ChevronRight,
} from 'lucide-react';
import { toast } from 'sonner';
import { toBnDigits } from '@/lib/bn-digits';

interface ErrorItem {
  _id: string;
  date: string;
  source: string;
  subject: string;
  topic: string;
  questionMissed: string;
  mistakeType: string;
  correctRule: string;
  resolvedStatus: 'Pending' | 'Re-solved' | 'Mastered';
}

const STATUS_TABS: Array<{ value: string; label: string }> = [
  { value: 'All', label: 'সব ভুল' },
  { value: 'Pending', label: 'পেন্ডিং' },
  { value: 'Re-solved', label: 'পুনরায় সমাধান' },
  { value: 'Mastered', label: 'মাস্টার্ড' },
];

export default function BankAdMistakesPage() {
  const [errors, setErrors] = useState<ErrorItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Filters
  const [selectedSubject, setSelectedSubject] = useState<string>('All');
  const [selectedType, setSelectedType] = useState<string>('All');
  const [selectedStatus, setSelectedStatus] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');

  // Add Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formSubject, setFormSubject] = useState('Math');
  const [formTopic, setFormTopic] = useState('');
  const [formQuestion, setFormQuestion] = useState('');
  const [formType, setFormType] = useState('Conceptual');
  const [formRule, setFormRule] = useState('');
  const [formSource, setFormSource] = useState('');

  // 10-Day Cram Drill Mode
  const [cramMode, setCramMode] = useState(false);
  const [cramIndex, setCramIndex] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  const fetchErrors = async () => {
    setLoadError(null);
    try {
      const res = await fetch('/api/bank-ad/errors', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok) {
        setLoadError(data?.error || 'মিসটেক লগ লোড করতে সমস্যা হয়েছে');
        return;
      }
      setErrors(data.errors || []);
    } catch {
      setLoadError('সার্ভারের সাথে সংযোগ করা যায়নি');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchErrors();
  }, []);

  const handleAddMistake = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formSubject || !formQuestion) {
      toast.error('বিষয় ও প্রশ্ন পূরণ করুন');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/bank-ad/errors', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          subject: formSubject,
          topic: formTopic,
          questionMissed: formQuestion,
          mistakeType: formType,
          correctRule: formRule,
          source: formSource,
        }),
      });

      if (res.ok) {
        toast.success('ভুল সফলভাবে রেকর্ড করা হয়েছে!');
        setModalOpen(false);
        setFormTopic('');
        setFormQuestion('');
        setFormRule('');
        setFormSource('');
        fetchErrors();
        window.dispatchEvent(new Event('bank-ad-updated'));
      } else {
        const err = await res.json();
        toast.error(err.error || 'সংরক্ষণ ব্যর্থ হয়েছে');
      }
    } catch {
      toast.error('সংরক্ষণ ব্যর্থ হয়েছে');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleResolved = async (id: string, currentStatus: string) => {
    const nextStatus =
      currentStatus === 'Pending'
        ? 'Re-solved'
        : currentStatus === 'Re-solved'
        ? 'Mastered'
        : 'Pending';
    const prevErrors = errors;
    try {
      setErrors((prev) =>
        prev.map((e) =>
          e._id === id ? { ...e, resolvedStatus: nextStatus as ErrorItem['resolvedStatus'] } : e
        )
      );
      const res = await fetch('/api/bank-ad/errors', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id, resolvedStatus: nextStatus }),
      });
      if (!res.ok) {
        setErrors(prevErrors);
        toast.error('আপডেট করতে ব্যর্থ হয়েছে');
        return;
      }
      toast.success(`স্ট্যাটাস: ${nextStatus}`);
      window.dispatchEvent(new Event('bank-ad-updated'));
    } catch {
      toast.error('আপডেট করতে ব্যর্থ হয়েছে');
      setErrors(prevErrors);
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('আপনি কি এই মিসটেক এন্ট্রি মুছে ফেলতে চান?')) return;
    const prevErrors = errors;
    try {
      setErrors((prev) => prev.filter((e) => e._id !== id));
      const res = await fetch(`/api/bank-ad/errors?id=${id}`, { method: 'DELETE' });
      if (!res.ok) {
        setErrors(prevErrors);
        toast.error('মুছে ফেলতে ব্যর্থ হয়েছে');
        return;
      }
      toast.success('মুছে ফেলা হয়েছে');
      window.dispatchEvent(new Event('bank-ad-updated'));
    } catch {
      toast.error('মুছে ফেলতে ব্যর্থ হয়েছে');
      setErrors(prevErrors);
    }
  };

  const resetFilters = () => {
    setSelectedSubject('All');
    setSelectedType('All');
    setSelectedStatus('All');
    setSearchQuery('');
  };

  const hasActiveFilters =
    selectedSubject !== 'All' ||
    selectedType !== 'All' ||
    selectedStatus !== 'All' ||
    searchQuery.trim() !== '';

  const filteredErrors = useMemo(() => {
    return errors.filter((e) => {
      if (selectedSubject !== 'All' && e.subject !== selectedSubject) return false;
      if (selectedType !== 'All' && e.mistakeType !== selectedType) return false;
      if (selectedStatus !== 'All' && e.resolvedStatus !== selectedStatus) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const inQ = (e.questionMissed || '').toLowerCase().includes(q);
        const inTopic = (e.topic || '').toLowerCase().includes(q);
        const inRule = (e.correctRule || '').toLowerCase().includes(q);
        if (!inQ && !inTopic && !inRule) return false;
      }
      return true;
    });
  }, [errors, selectedSubject, selectedType, selectedStatus, searchQuery]);

  const stats = useMemo(() => {
    const total = errors.length;
    const pending = errors.filter((e) => e.resolvedStatus === 'Pending').length;
    const resolved = errors.filter((e) => e.resolvedStatus === 'Re-solved').length;
    const mastered = errors.filter((e) => e.resolvedStatus === 'Mastered').length;
    return { total, pending, resolved, mastered };
  }, [errors]);

  const pendingErrors = useMemo(
    () => errors.filter((e) => e.resolvedStatus === 'Pending'),
    [errors]
  );

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-44 rounded-3xl bg-cream border border-line" />
        <div className="h-14 rounded-2xl bg-white border border-line" />
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-32 rounded-2xl bg-white border border-line" />
          ))}
        </div>
      </div>
    );
  }

  if (loadError && errors.length === 0) {
    return (
      <div className="bg-white border border-line rounded-3xl p-8 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-warning-text mx-auto" />
        <div className="space-y-1">
          <h3 className="text-base font-bold text-ink">মিসটেক ভল্ট লোড করা যায়নি</h3>
          <p className="text-xs text-muted">{loadError}</p>
        </div>
        <button
          onClick={() => {
            setLoading(true);
            fetchErrors();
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
    <div className="space-y-6 animate-in fade-in">
      {/* Header + 4 KPI Cards */}
      <div className="bg-cream border border-line rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 text-danger border border-rose-200 text-xs font-bold">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>সর্বোচ্চ ROI টুল</span>
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-ink tracking-tight">
              ভুল ও মিসটেক ভল্ট (Error Log)
            </h2>
            <p className="text-xs sm:text-sm text-muted">
              মক টেস্ট ও অনুশীলনের ভুলগুলো জমা রাখুন — পরীক্ষার শেষ ১০ দিনে ক্র্যাম ড্রিলের মাধ্যমে পুনরাবৃত্তি রোধ করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
            {pendingErrors.length > 0 && (
              <button
                onClick={() => {
                  setCramIndex(0);
                  setShowAnswer(false);
                  setCramMode(true);
                }}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white font-bold text-xs transition shadow-sm"
              >
                <Flame className="w-4 h-4 fill-white" />
                <span>ক্র্যাম ড্রিল ({toBnDigits(pendingErrors.length)}টি পেন্ডিং)</span>
              </button>
            )}

            <button
              onClick={() => setModalOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold text-xs transition shadow-sm"
            >
              <Plus className="w-4 h-4" />
              <span>নতুন ভুল যোগ করুন</span>
            </button>
          </div>
        </div>

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-white rounded-2xl p-3.5 border border-line">
            <span className="text-xs text-muted block">মোট রেকর্ড</span>
            <span className="text-2xl font-black text-ink">{toBnDigits(stats.total)}</span>
          </div>
          <div className="bg-white rounded-2xl p-3.5 border border-line">
            <span className="text-xs text-muted block">পেন্ডিং</span>
            <span className="text-2xl font-black text-amber-600">{toBnDigits(stats.pending)}</span>
          </div>
          <div className="bg-white rounded-2xl p-3.5 border border-line">
            <span className="text-xs text-muted block">পুনরায় সমাধান</span>
            <span className="text-2xl font-black text-sky-600">{toBnDigits(stats.resolved)}</span>
          </div>
          <div className="bg-white rounded-2xl p-3.5 border border-line">
            <span className="text-xs text-muted block">মাস্টার্ড</span>
            <span className="text-2xl font-black text-success">{toBnDigits(stats.mastered)}</span>
          </div>
        </div>
      </div>

      {/* Status Quick Tabs + Filters */}
      <div className="bg-white border border-line rounded-2xl p-4 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-line">
          <div className="flex flex-wrap items-center gap-1.5">
            {STATUS_TABS.map((tab) => {
              const active = selectedStatus === tab.value;
              return (
                <button
                  key={tab.value}
                  onClick={() => setSelectedStatus(tab.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition ${
                    active
                      ? 'bg-primary text-white border-primary'
                      : 'bg-cream/50 text-ink border-line hover:bg-cream'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {hasActiveFilters && (
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs text-primary hover:text-primary-dark font-semibold"
            >
              <RotateCcw className="w-3 h-3" />
              <span>ফিল্টার রিসেট</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-muted" />
            <input
              type="text"
              placeholder="প্রশ্ন, টপিক বা নিয়ম খুঁজুন…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-cream/40 border border-line rounded-xl pl-9 pr-3 py-2 text-xs text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
            />
          </div>

          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="bg-cream/40 border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary font-medium"
          >
            <option value="All">সকল বিষয় (All Subjects)</option>
            <option value="Math">Math</option>
            <option value="Analytical">Analytical</option>
            <option value="English">English</option>
            <option value="Bangla">Bangla</option>
            <option value="Banking & GK">Banking & GK</option>
            <option value="ICT">ICT</option>
          </select>

          <select
            value={selectedType}
            onChange={(e) => setSelectedType(e.target.value)}
            className="bg-cream/40 border border-line rounded-xl px-3 py-2 text-xs text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary font-medium"
          >
            <option value="All">সকল ভুলের ধরন</option>
            <option value="Conceptual">Conceptual (ধারণাগত)</option>
            <option value="Calculation Error">Calculation Error (গণনা ভুল)</option>
            <option value="Misread Question">Misread Question (প্রশ্ন ভুল পড়া)</option>
            <option value="Silly Guess">Silly Guess (অনুমান)</option>
            <option value="Time Pressure">Time Pressure (সময়ের চাপ)</option>
          </select>
        </div>
      </div>

      {/* Mistakes List */}
      <div className="space-y-3">
        {filteredErrors.length === 0 ? (
          <div className="bg-white border border-line rounded-3xl p-10 text-center space-y-3 shadow-sm">
            <CheckCircle2 className="w-10 h-10 text-success mx-auto" />
            <h4 className="text-base font-bold text-ink">কোনো ভুল পাওয়া যায়নি!</h4>
            <p className="text-xs text-muted max-w-md mx-auto">
              {hasActiveFilters
                ? 'আপনার নির্বাচিত ফিল্টারে কোনো ভুল নেই। ফিল্টার রিসেট করে সব দেখুন।'
                : 'মক টেস্ট বা অনুশীলনের ভুলগুলো নিয়মিত এখানে যুক্ত করে রিভিশন ড্রিল করুন।'}
            </p>
            {hasActiveFilters ? (
              <button
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark transition"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>সব ভুল দেখুন</span>
              </button>
            ) : (
              <button
                onClick={() => setModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary-dark transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>প্রথম ভুল যোগ করুন</span>
              </button>
            )}
          </div>
        ) : (
          filteredErrors.map((item) => {
            const isPending = item.resolvedStatus === 'Pending';
            const isMastered = item.resolvedStatus === 'Mastered';
            return (
              <div
                key={item._id}
                className={`bg-white border rounded-2xl p-4 sm:p-5 transition-all duration-200 space-y-3 shadow-sm ${
                  isPending
                    ? 'border-line hover:border-primary/40'
                    : isMastered
                    ? 'border-emerald-200 bg-emerald-50/30'
                    : 'border-sky-200 bg-sky-50/30'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-cream border border-line text-ink font-bold text-xs">
                      {item.subject}
                    </span>
                    {item.topic && (
                      <span className="px-2 py-0.5 rounded-lg bg-primary-tint text-primary border border-teal-200 text-xs font-medium">
                        {item.topic}
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-lg bg-rose-50 text-danger text-[11px] font-semibold border border-rose-200">
                      {item.mistakeType}
                    </span>
                    {item.source && (
                      <span className="text-[11px] text-muted">সোর্স: {item.source}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-auto">
                    <button
                      onClick={() => handleToggleResolved(item._id, item.resolvedStatus)}
                      className={`px-3 py-1 rounded-xl text-xs font-semibold border transition inline-flex items-center gap-1 ${
                        isMastered
                          ? 'bg-emerald-50 text-success border-emerald-200'
                          : item.resolvedStatus === 'Re-solved'
                          ? 'bg-sky-50 text-sky-700 border-sky-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200 hover:bg-amber-100'
                      }`}
                      title="স্ট্যাটাস পরিবর্তন করতে ক্লিক করুন"
                    >
                      <span>{item.resolvedStatus}</span>
                      <ChevronRight className="w-3 h-3 opacity-60" />
                    </button>

                    <button
                      onClick={() => handleDelete(item._id)}
                      className="p-1.5 rounded-lg text-muted hover:text-danger hover:bg-rose-50 transition"
                      title="মুছুন"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Question + Fix */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl bg-cream/60 border border-line space-y-1">
                    <span className="text-[10px] text-muted font-bold uppercase tracking-wider block">
                      ভুল হওয়া প্রশ্ন / কনসেপ্ট
                    </span>
                    <p className="text-xs sm:text-sm font-semibold text-ink leading-relaxed">
                      {item.questionMissed}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-emerald-50/50 border border-emerald-200/80 space-y-1">
                    <span className="text-[10px] text-success font-bold uppercase tracking-wider block">
                      সঠিক নিয়ম / শর্টকাট ফিক্স
                    </span>
                    <p className="text-xs text-ink leading-relaxed font-mono">
                      {item.correctRule || 'কোনো নির্দিষ্ট নিয়ম যোগ করা হয়নি'}
                    </p>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Mistake Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/40 backdrop-blur-sm animate-in fade-in overflow-y-auto">
          <div className="bg-white border border-line rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl relative text-ink my-8">
            <button
              onClick={() => setModalOpen(false)}
              className="absolute top-5 right-5 text-muted hover:text-ink p-1 rounded-lg hover:bg-cream transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1 mb-6">
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-rose-50 text-danger border border-rose-200 font-semibold">
                মিসটেক লগ
              </span>
              <h3 className="text-xl font-bold text-ink">নতুন ভুল রেকর্ড করুন</h3>
              <p className="text-xs text-muted">
                ভুলের কারণ ও সঠিক নিয়ম নোট করুন যাতে পরবর্তীতে একই ভুল না হয়।
              </p>
            </div>

            <form onSubmit={handleAddMistake} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted font-medium mb-1">বিষয় (Subject)</label>
                  <select
                    value={formSubject}
                    onChange={(e) => setFormSubject(e.target.value)}
                    className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  >
                    <option value="Math">Math</option>
                    <option value="Analytical">Analytical</option>
                    <option value="English">English</option>
                    <option value="Bangla">Bangla</option>
                    <option value="Banking & GK">Banking & GK</option>
                    <option value="ICT">ICT</option>
                  </select>
                </div>

                <div>
                  <label className="block text-muted font-medium mb-1">টপিক (Topic)</label>
                  <input
                    type="text"
                    placeholder="যেমন: Percentage, Subject-Verb"
                    value={formTopic}
                    onChange={(e) => setFormTopic(e.target.value)}
                    className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-muted font-medium mb-1">ভুলের ধরন</label>
                  <select
                    value={formType}
                    onChange={(e) => setFormType(e.target.value)}
                    className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  >
                    <option value="Conceptual">Conceptual (ধারণাগত ভুল)</option>
                    <option value="Calculation Error">Calculation Error (গণনা ভুল)</option>
                    <option value="Misread Question">Misread Question (প্রশ্ন ভুল পড়া)</option>
                    <option value="Silly Guess">Silly Guess (অনুমান)</option>
                    <option value="Time Pressure">Time Pressure (সময়ের চাপ)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-muted font-medium mb-1">সোর্স (Mock / Book)</label>
                  <input
                    type="text"
                    placeholder="যেমন: Mock 03, Khairul Math"
                    value={formSource}
                    onChange={(e) => setFormSource(e.target.value)}
                    className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="block text-muted font-medium mb-1">ভুল হওয়া প্রশ্ন বা কনসেপ্ট *</label>
                <textarea
                  rows={2}
                  required
                  value={formQuestion}
                  onChange={(e) => setFormQuestion(e.target.value)}
                  placeholder="কোন প্রশ্নটিতে ভুল হয়েছিল…"
                  className="w-full bg-white border border-line rounded-xl p-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                />
              </div>

              <div>
                <label className="block text-success font-medium mb-1">সঠিক সমাধান / সূত্র / ফিক্স *</label>
                <textarea
                  rows={2}
                  value={formRule}
                  onChange={(e) => setFormRule(e.target.value)}
                  placeholder="সঠিক নিয়ম, শর্টকাট সূত্র বা মনে রাখার কৌশল…"
                  className="w-full bg-white border border-line rounded-xl p-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary font-mono"
                />
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-xl text-muted hover:text-ink"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold transition shadow-sm disabled:opacity-50"
                >
                  {saving ? 'সংরক্ষণ হচ্ছে…' : 'রেকর্ড সেভ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* 10-Day Cram Drill Mode Modal */}
      {cramMode && pendingErrors.length > 0 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-md animate-in fade-in">
          <div className="bg-white border border-line rounded-3xl w-full max-w-lg p-6 sm:p-8 shadow-2xl relative text-ink space-y-5">
            <button
              onClick={() => setCramMode(false)}
              className="absolute top-5 right-5 text-muted hover:text-ink p-1 rounded-lg hover:bg-cream transition"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-2 pr-8">
              <div className="flex items-center justify-between">
                <span className="text-xs px-2.5 py-1 rounded-full bg-amber-50 text-amber-800 border border-amber-200 font-bold">
                  ড্রিল কার্ড {toBnDigits(cramIndex + 1)} / {toBnDigits(pendingErrors.length)}
                </span>
                <span className="text-xs text-muted">
                  {pendingErrors[cramIndex]?.subject} • {pendingErrors[cramIndex]?.mistakeType}
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-500 rounded-full transition-all"
                  style={{
                    width: `${Math.round(((cramIndex + 1) / pendingErrors.length) * 100)}%`,
                  }}
                />
              </div>
            </div>

            <div className="p-6 bg-cream/70 rounded-2xl border border-line min-h-[150px] flex flex-col justify-center">
              <span className="text-[10px] text-muted uppercase tracking-wider block mb-2">
                প্রশ্ন / কনসেপ্ট:
              </span>
              <p className="text-base font-semibold text-ink leading-relaxed">
                {pendingErrors[cramIndex]?.questionMissed}
              </p>
            </div>

            {showAnswer ? (
              <div className="p-5 bg-emerald-50 border border-emerald-200 rounded-2xl space-y-1 animate-in fade-in">
                <span className="text-[10px] text-success font-bold uppercase tracking-wider block">
                  সঠিক নিয়ম / ফিক্স:
                </span>
                <p className="text-sm text-ink font-mono leading-relaxed">
                  {pendingErrors[cramIndex]?.correctRule || 'কোনো নির্দিষ্ট নিয়ম নোট করা নেই'}
                </p>
              </div>
            ) : (
              <button
                onClick={() => setShowAnswer(true)}
                className="w-full py-3 bg-primary-tint hover:bg-primary text-primary hover:text-white border border-teal-200 rounded-xl font-semibold text-xs transition"
              >
                উত্তর ও সঠিক নিয়ম দেখুন
              </button>
            )}

            <div className="flex items-center justify-between gap-3 pt-2">
              <button
                onClick={() => {
                  handleToggleResolved(pendingErrors[cramIndex]._id, 'Pending');
                  if (cramIndex < pendingErrors.length - 1) {
                    setCramIndex(cramIndex + 1);
                    setShowAnswer(false);
                  } else {
                    setCramMode(false);
                  }
                }}
                className="px-4 py-2.5 bg-success hover:bg-emerald-800 text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>মাস্টার্ড মার্ক করুন</span>
              </button>

              <button
                onClick={() => {
                  if (cramIndex < pendingErrors.length - 1) {
                    setCramIndex(cramIndex + 1);
                    setShowAnswer(false);
                  } else {
                    toast.success('🎉 ড্রিল সম্পন্ন হয়েছে!');
                    setCramMode(false);
                  }
                }}
                className="px-4 py-2.5 bg-cream hover:bg-slate-100 border border-line text-ink rounded-xl text-xs font-semibold transition"
              >
                পরবর্তী ভুল →
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
