'use client';

import React, { useEffect, useState, useMemo } from 'react';
import {
  Award,
  Plus,
  TrendingUp,
  Clock,
  CheckCircle2,
  AlertTriangle,
  X,
  Target,
  RefreshCw,
  Edit3,
  BarChart3,
} from 'lucide-react';
import { toast } from 'sonner';
import { toBnDigits } from '@/lib/bn-digits';

interface MockTest {
  _id?: string;
  mockNumber: number;
  date: string;
  source: string;
  attempted: number;
  correct: number;
  wrong: number;
  netScore: number;
  accuracy: number;
  timeMinutes: number;
  sectionScores?: {
    english: number;
    bangla: number;
    math: number;
    analytical: number;
    gk: number;
    ict: number;
    written: number;
  };
  reviewNotes: string;
}

export default function BankAdMocksPage() {
  const [mocks, setMocks] = useState<MockTest[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [targetScore, setTargetScore] = useState<number>(70);

  // Edit / Add Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form fields
  const [formNumber, setFormNumber] = useState<number>(1);
  const [formDate, setFormDate] = useState<string>('');
  const [formSource, setFormSource] = useState<string>('');
  const [formAttempted, setFormAttempted] = useState<number>(0);
  const [formCorrect, setFormCorrect] = useState<number>(0);
  const [formWrong, setFormWrong] = useState<number>(0);
  const [formTime, setFormTime] = useState<number>(60);
  const [formNotes, setFormNotes] = useState<string>('');
  const [sectionEng, setSectionEng] = useState<number>(0);
  const [sectionBan, setSectionBan] = useState<number>(0);
  const [sectionMath, setSectionMath] = useState<number>(0);
  const [sectionAna, setSectionAna] = useState<number>(0);
  const [sectionGk, setSectionGk] = useState<number>(0);
  const [sectionIct, setSectionIct] = useState<number>(0);
  const [sectionWritten, setSectionWritten] = useState<number>(0);

  const fetchMocks = async () => {
    setLoadError(null);
    try {
      const [mocksRes, overviewRes] = await Promise.all([
        fetch('/api/bank-ad/mocks', { cache: 'no-store' }),
        fetch('/api/bank-ad/overview', { cache: 'no-store' }),
      ]);
      const mocksData = await mocksRes.json();
      const overviewData = await overviewRes.json();

      if (!mocksRes.ok) {
        setLoadError(mocksData?.error || 'মক টেস্ট লোড করতে সমস্যা হয়েছে');
        return;
      }

      setMocks(mocksData.mocks || []);
      setTargetScore(overviewData?.enrollment?.targetPreliNetScore || 70);
    } catch {
      setLoadError('সার্ভারের সাথে সংযোগ করা যায়নি');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMocks();
  }, []);

  const openLogModal = (mock?: MockTest) => {
    if (mock) {
      setFormNumber(mock.mockNumber);
      setFormDate(mock.date || new Date().toISOString().slice(0, 10));
      setFormSource(mock.source || '');
      setFormAttempted(mock.attempted || 0);
      setFormCorrect(mock.correct || 0);
      setFormWrong(mock.wrong || 0);
      setFormTime(mock.timeMinutes || 60);
      setFormNotes(mock.reviewNotes || '');
      setSectionEng(mock.sectionScores?.english || 0);
      setSectionBan(mock.sectionScores?.bangla || 0);
      setSectionMath(mock.sectionScores?.math || 0);
      setSectionAna(mock.sectionScores?.analytical || 0);
      setSectionGk(mock.sectionScores?.gk || 0);
      setSectionIct(mock.sectionScores?.ict || 0);
      setSectionWritten(mock.sectionScores?.written || 0);
    } else {
      const emptySlot = mocks.find((m) => m.attempted === 0);
      const nextNum = emptySlot ? emptySlot.mockNumber : 1;
      setFormNumber(nextNum);
      setFormDate(new Date().toISOString().slice(0, 10));
      setFormSource('');
      setFormAttempted(0);
      setFormCorrect(0);
      setFormWrong(0);
      setFormTime(60);
      setFormNotes('');
      setSectionEng(0);
      setSectionBan(0);
      setSectionMath(0);
      setSectionAna(0);
      setSectionGk(0);
      setSectionIct(0);
      setSectionWritten(0);
    }
    setModalOpen(true);
  };

  const handleSaveMock = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/bank-ad/mocks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mockNumber: formNumber,
          date: formDate,
          source: formSource,
          attempted: formAttempted,
          correct: formCorrect,
          wrong: formWrong,
          timeMinutes: formTime,
          reviewNotes: formNotes,
          sectionScores: {
            english: sectionEng,
            bangla: sectionBan,
            math: sectionMath,
            analytical: sectionAna,
            gk: sectionGk,
            ict: sectionIct,
            written: sectionWritten,
          },
        }),
      });

      if (res.ok) {
        toast.success(`Mock ${formNumber} সফলভাবে সেভ হয়েছে!`);
        setModalOpen(false);
        fetchMocks();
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

  const attemptedMocks = useMemo(() => mocks.filter((m) => m.attempted > 0), [mocks]);

  const stats = useMemo(() => {
    const count = attemptedMocks.length;
    if (count === 0) return { count: 0, avgNet: 0, maxNet: 0, avgAcc: 0 };
    const avgNet = +(attemptedMocks.reduce((acc, m) => acc + m.netScore, 0) / count).toFixed(2);
    const maxNet = Math.max(...attemptedMocks.map((m) => m.netScore));
    const avgAcc = +(attemptedMocks.reduce((acc, m) => acc + m.accuracy, 0) / count).toFixed(1);
    return { count, avgNet, maxNet, avgAcc };
  }, [attemptedMocks]);

  const liveNet = +(formCorrect - formWrong * 0.25).toFixed(2);
  const liveAcc = formAttempted > 0 ? +((formCorrect / formAttempted) * 100).toFixed(1) : 0;

  if (loading) {
    return (
      <div className="space-y-5 animate-pulse">
        <div className="h-44 rounded-3xl bg-cream border border-line" />
        <div className="h-40 rounded-3xl bg-white border border-line" />
        <div className="h-52 rounded-3xl bg-white border border-line" />
      </div>
    );
  }

  if (loadError && mocks.length === 0) {
    return (
      <div className="bg-white border border-line rounded-3xl p-8 text-center space-y-4">
        <AlertTriangle className="w-10 h-10 text-warning-text mx-auto" />
        <div className="space-y-1">
          <h3 className="text-base font-bold text-ink">মক টেস্ট লোড করা যায়নি</h3>
          <p className="text-xs text-muted">{loadError}</p>
        </div>
        <button
          onClick={() => {
            setLoading(true);
            fetchMocks();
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
      {/* Header & KPI Strip */}
      <div className="bg-cream border border-line rounded-3xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white border border-line text-primary text-xs font-bold">
                <Award className="w-3.5 h-3.5" />
                <span>২৫টি মক স্লট</span>
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-muted">
                <Target className="w-3.5 h-3.5 text-primary" />
                টার্গেট কাটঅফ: <strong className="text-ink">{toBnDigits(targetScore)}+</strong>
              </span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-ink tracking-tight">
              মক টেস্ট হাব ও পারফরম্যান্স ট্র্যাকার
            </h2>
            <p className="text-xs sm:text-sm text-muted">
              নেগেটিভ মার্কিং (সঠিক − ০.২৫ × ভুল) সহ স্বয়ংক্রিয় নেট স্কোর ও অ্যাকুরেসি বিশ্লেষণ।
            </p>
          </div>

          <button
            onClick={() => openLogModal()}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-dark text-white font-bold text-xs transition shadow-sm self-start md:self-auto"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন মক লগ করুন</span>
          </button>
        </div>

        {/* 4 Summary Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <div className="bg-white p-4 rounded-2xl border border-line">
            <div className="text-muted text-xs mb-1 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
              <span>প্রদত্ত মক টেস্ট</span>
            </div>
            <div className="text-2xl font-black text-ink">
              {toBnDigits(stats.count)}{' '}
              <span className="text-xs font-semibold text-muted">/ ২৫</span>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-line">
            <div className="text-muted text-xs mb-1 flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-primary" />
              <span>গড় নেট স্কোর</span>
            </div>
            <div
              className={`text-2xl font-black ${
                stats.avgNet >= targetScore ? 'text-success' : 'text-primary'
              }`}
            >
              {stats.avgNet}{' '}
              <span className="text-xs font-semibold text-muted">/ ১০০</span>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-line">
            <div className="text-muted text-xs mb-1 flex items-center gap-1.5">
              <Award className="w-3.5 h-3.5 text-amber-500" />
              <span>সর্বোচ্চ নেট স্কোর</span>
            </div>
            <div className="text-2xl font-black text-amber-600">
              {stats.maxNet}{' '}
              <span className="text-xs font-semibold text-muted">/ ১০০</span>
            </div>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-line">
            <div className="text-muted text-xs mb-1 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-primary" />
              <span>গড় নির্ভুলতা</span>
            </div>
            <div className="text-2xl font-black text-ink">{stats.avgAcc}%</div>
          </div>
        </div>
      </div>

      {/* Score Progression Chart */}
      {attemptedMocks.length > 0 && (
        <div className="bg-white border border-line rounded-3xl p-5 sm:p-7 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-ink flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" />
              <span>নেট স্কোর অগ্রগতি ও কাট-অফ ট্রেন্ডলাইন</span>
            </h3>
            <div className="flex items-center gap-4 text-xs">
              <div className="flex items-center gap-1.5 text-primary font-medium">
                <span className="w-3 h-1.5 bg-primary rounded-full" />
                <span>মক নেট স্কোর</span>
              </div>
              <div className="flex items-center gap-1.5 text-danger font-medium">
                <span className="w-3 h-0.5 border-b-2 border-dashed border-danger" />
                <span>টার্গেট ({toBnDigits(targetScore)})</span>
              </div>
            </div>
          </div>

          <div className="relative h-44 w-full bg-cream/60 rounded-2xl p-4 flex items-end justify-between gap-2 overflow-x-auto border border-line">
            <div
              className="absolute left-0 right-0 border-b-2 border-dashed border-rose-400/70 pointer-events-none"
              style={{ bottom: `${(targetScore / 100) * 80 + 10}%` }}
            >
              <span className="text-[10px] text-danger bg-cream px-1.5 py-0.5 rounded ml-2 font-mono font-semibold">
                টার্গেট: {targetScore}
              </span>
            </div>

            {attemptedMocks.map((m) => {
              const heightPercent = Math.max(5, Math.min(95, m.netScore));
              const isPassed = m.netScore >= targetScore;
              return (
                <div
                  key={m.mockNumber}
                  className="flex-1 min-w-[30px] max-w-[48px] flex flex-col items-center gap-1 group z-10"
                >
                  <span className="text-[10px] font-mono text-ink font-bold opacity-0 group-hover:opacity-100 transition whitespace-nowrap">
                    {m.netScore}
                  </span>
                  <div className="w-full bg-slate-200/80 rounded-t-lg h-32 flex items-end overflow-hidden">
                    <div
                      className={`w-full rounded-t-lg transition-all duration-500 ${
                        isPassed
                          ? 'bg-gradient-to-t from-emerald-600 to-teal-500'
                          : 'bg-gradient-to-t from-primary-dark to-primary'
                      }`}
                      style={{ height: `${heightPercent}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-muted">
                    M{m.mockNumber}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Compact 25-Slot Navigator */}
      <div className="bg-white border border-line rounded-3xl p-5 sm:p-6 space-y-4 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm sm:text-base font-bold text-ink">
              ২৫টি মক টেস্ট স্লট বোর্ড
            </h3>
            <p className="text-xs text-muted">
              যেকোনো স্লটে ক্লিক করে ফলাফল লগ বা এডিট করুন।
            </p>
          </div>
          <div className="flex items-center gap-3 text-[11px] text-muted">
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block" /> টার্গেট পূরণ
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-primary inline-block" /> সম্পন্ন
            </span>
            <span className="inline-flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded bg-cream border border-line inline-block" /> বাকি
            </span>
          </div>
        </div>

        <div className="grid grid-cols-5 gap-2 sm:gap-2.5">
          {mocks.map((mock) => {
            const hasData = mock.attempted > 0;
            const passed = hasData && mock.netScore >= targetScore;
            return (
              <button
                key={mock.mockNumber}
                onClick={() => openLogModal(mock)}
                className={`p-2.5 rounded-xl border text-center transition flex flex-col items-center justify-center gap-0.5 ${
                  passed
                    ? 'bg-emerald-50 border-emerald-300 text-success hover:bg-emerald-100/70'
                    : hasData
                    ? 'bg-primary-tint border-teal-200 text-primary hover:bg-teal-100/70'
                    : 'bg-cream/50 border-line text-muted hover:border-primary/40 hover:text-ink'
                }`}
              >
                <span className="text-[10px] font-bold">
                  #{String(mock.mockNumber).padStart(2, '0')}
                </span>
                <span className="text-xs font-black font-mono">
                  {hasData ? mock.netScore : '+'}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Attempted Mocks Detailed Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-sm sm:text-base font-bold text-ink">
            প্রদত্ত মক টেস্টের বিবরণ ({toBnDigits(attemptedMocks.length)})
          </h3>
        </div>

        {attemptedMocks.length === 0 ? (
          <div className="bg-white border border-line rounded-3xl p-10 text-center space-y-3 shadow-sm">
            <Award className="w-10 h-10 text-primary/60 mx-auto" />
            <h4 className="text-sm sm:text-base font-bold text-ink">
              এখনো কোনো মক টেস্ট লগ করা হয়নি
            </h4>
            <p className="text-xs text-muted max-w-md mx-auto">
              উপরের &ldquo;নতুন মক লগ করুন&rdquo; বা স্লট বোর্ডের যেকোনো নম্বরে ক্লিক করে আপনার প্রথম মক টেস্টের স্কোর সংরক্ষণ করুন।
            </p>
            <button
              onClick={() => openLogModal()}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary-dark text-white text-xs font-bold transition"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>প্রথম মক লগ করুন</span>
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {attemptedMocks.map((mock) => {
              const isTargetPassed = mock.netScore >= targetScore;
              return (
                <div
                  key={mock.mockNumber}
                  className="bg-white border border-line hover:border-primary/40 rounded-2xl p-4 sm:p-5 space-y-3 shadow-sm transition"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-cream border border-line text-ink font-mono font-bold text-xs">
                          Mock {String(mock.mockNumber).padStart(2, '0')}
                        </span>
                        <span className="text-xs text-muted">{mock.date}</span>
                      </div>
                      <h4 className="text-sm font-bold text-ink">
                        {mock.source || 'Standard Mock Set'}
                      </h4>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`px-3 py-1 rounded-xl border font-mono font-black text-sm ${
                          isTargetPassed
                            ? 'bg-emerald-50 text-success border-emerald-200'
                            : 'bg-primary-tint text-primary border-teal-200'
                        }`}
                      >
                        {mock.netScore}
                      </span>
                      <button
                        onClick={() => openLogModal(mock)}
                        className="p-2 rounded-xl bg-cream hover:bg-primary-tint text-muted hover:text-primary border border-line transition"
                        title="এডিট করুন"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Stats Pills */}
                  <div className="grid grid-cols-4 gap-2 text-center">
                    <div className="bg-cream/60 rounded-xl p-2 border border-line">
                      <span className="text-[10px] text-muted block">চেষ্টা</span>
                      <span className="text-xs font-bold text-ink">{mock.attempted}</span>
                    </div>
                    <div className="bg-emerald-50/70 rounded-xl p-2 border border-emerald-200">
                      <span className="text-[10px] text-success block">সঠিক</span>
                      <span className="text-xs font-bold text-success">{mock.correct}</span>
                    </div>
                    <div className="bg-rose-50/70 rounded-xl p-2 border border-rose-200">
                      <span className="text-[10px] text-danger block">ভুল</span>
                      <span className="text-xs font-bold text-danger">{mock.wrong}</span>
                    </div>
                    <div className="bg-cream/60 rounded-xl p-2 border border-line">
                      <span className="text-[10px] text-muted block">অ্যাকুরেসি</span>
                      <span className="text-xs font-bold text-ink">{mock.accuracy}%</span>
                    </div>
                  </div>

                  {/* Footer time & notes */}
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-line text-xs text-muted">
                    <span className="inline-flex items-center gap-1 whitespace-nowrap">
                      <Clock className="w-3.5 h-3.5" />
                      {mock.timeMinutes} মিনিট
                    </span>
                    {mock.reviewNotes && (
                      <p className="truncate text-ink/80 max-w-[70%]">{mock.reviewNotes}</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Log Mock Modal */}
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
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-primary-tint text-primary border border-teal-200 font-semibold">
                Mock {String(formNumber).padStart(2, '0')}
              </span>
              <h3 className="text-xl font-bold text-ink">মক টেস্ট ফলাফল এন্ট্রি</h3>
              <p className="text-xs text-muted">
                সঠিক ও ভুলের সংখ্যা দিন; নেট স্কোর স্বয়ংক্রিয়ভাবে গণনা করা হবে।
              </p>
            </div>

            <form onSubmit={handleSaveMock} className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-muted font-medium mb-1">তারিখ</label>
                  <input
                    type="date"
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-muted font-medium mb-1">সময় (মিনিট)</label>
                  <input
                    type="number"
                    min="1"
                    max="180"
                    value={formTime}
                    onChange={(e) => setFormTime(Number(e.target.value))}
                    className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>
                <div>
                  <label className="block text-muted font-medium mb-1">মক সোর্স / বই</label>
                  <input
                    type="text"
                    placeholder="যেমন: Biddabari Mock 02"
                    value={formSource}
                    onChange={(e) => setFormSource(e.target.value)}
                    className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                  />
                </div>
              </div>

              {/* Core Score Inputs */}
              <div className="p-4 bg-cream/70 border border-line rounded-2xl space-y-3">
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-muted font-medium mb-1">মোট চেষ্টা</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={formAttempted}
                      onChange={(e) => setFormAttempted(Number(e.target.value))}
                      className="w-full bg-white border border-line rounded-xl px-3 py-2 text-ink text-center font-bold focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
                    />
                  </div>

                  <div>
                    <label className="block text-success font-medium mb-1">সঠিক (Correct)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={formCorrect}
                      onChange={(e) => setFormCorrect(Number(e.target.value))}
                      className="w-full bg-white border border-emerald-300 rounded-xl px-3 py-2 text-success text-center font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-danger font-medium mb-1">ভুল (Wrong)</label>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={formWrong}
                      onChange={(e) => setFormWrong(Number(e.target.value))}
                      className="w-full bg-white border border-rose-300 rounded-xl px-3 py-2 text-danger text-center font-bold focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
                    />
                  </div>
                </div>

                {/* Auto Calculated Preview */}
                <div className="flex items-center justify-between p-3 rounded-xl bg-white border border-line">
                  <div>
                    <span className="text-[10px] text-muted block">স্বয়ংক্রিয় নেট স্কোর:</span>
                    <span className="text-xl font-black text-primary font-mono">{liveNet}</span>
                    <span className="text-[10px] text-muted ml-1">/ ১০০</span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10px] text-muted block">নির্ভুলতা (Accuracy):</span>
                    <span className="text-base font-bold text-ink font-mono">{liveAcc}%</span>
                  </div>
                </div>
              </div>

              {/* Sectional Breakdown */}
              <div className="space-y-2">
                <span className="text-[11px] font-semibold text-muted block">
                  বিষয়ভিত্তিক স্কোর (ঐচ্ছিক):
                </span>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {[
                    { label: 'Eng (/20)', val: sectionEng, set: setSectionEng },
                    { label: 'Ban (/20)', val: sectionBan, set: setSectionBan },
                    { label: 'Math (/20)', val: sectionMath, set: setSectionMath },
                    { label: 'Ana (/20)', val: sectionAna, set: setSectionAna },
                    { label: 'GK (/10)', val: sectionGk, set: setSectionGk },
                    { label: 'ICT (/10)', val: sectionIct, set: setSectionIct },
                  ].map((sec) => (
                    <div key={sec.label}>
                      <span className="text-[10px] text-muted block">{sec.label}</span>
                      <input
                        type="number"
                        value={sec.val || ''}
                        onChange={(e) => sec.set(Number(e.target.value))}
                        className="w-full bg-white border border-line rounded-lg p-1.5 text-center text-ink focus:outline-none focus:border-primary"
                      />
                    </div>
                  ))}
                </div>
              </div>

              {/* Review Notes */}
              <div>
                <label className="block text-muted font-medium mb-1">
                  মক পরবর্তী পর্যালোচনা ও অ্যাকশন প্ল্যান
                </label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="কোথায় সময় বেশি লেগেছে বা কোন চ্যাপ্টারে দুর্বলতা ছিল…"
                  className="w-full bg-white border border-line rounded-xl p-2.5 text-ink placeholder:text-muted focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary"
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
                  {saving ? 'সংরক্ষণ হচ্ছে…' : 'মক ফলাফল সেভ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
