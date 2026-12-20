'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';
import { toBnDigits } from '../../lib/bn-digits';

interface TopicRow {
  topicKey: string;
  labelBn: string;
  subjectKey: string;
  subjectLabelBn: string;
  score: number;
  questions: number;
  noteStatus: string;
  noteCategorySlug?: string | null;
  lowConfidenceCount?: number;
  lowConfidenceReviewedCount?: number;
}

type Tab = 'notes' | 'practice' | 'explain' | 'confidence';

async function apiGet(url: string) {
  const res = await fetch(url);
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) throw new Error(json?.error || json?.errors?.join(', ') || 'লোড করা যায়নি');
  return json;
}

async function apiPost(body: Record<string, any>) {
  const res = await fetch('/api/admin/prepare', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.success) {
    const msg = json?.error || (Array.isArray(json?.errors) ? json.errors.join(' · ') : 'সেভ করা যায়নি');
    throw new Error(msg);
  }
  return json;
}

const CATEGORY_OPTIONS = [
  { slug: '', label: 'সবার জন্য (shared)' },
  { slug: 'bank', label: 'ব্যাংক' },
  { slug: 'bcs', label: 'বিসিএস' },
  { slug: 'ntrca', label: 'এনটিআরসিএ' },
  { slug: 'primary', label: 'প্রাথমিক শিক্ষক' },
  { slug: 'govt', label: 'সরকারি চাকরি' },
];

const inputCls =
  'w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white text-slate-900 focus:outline-none focus:border-[#0F766E]';
const labelCls = 'block text-xs font-black text-slate-700 mb-1';

export default function EditorialPanel() {
  const [tab, setTab] = useState<Tab>('notes');
  const [topics, setTopics] = useState<TopicRow[]>([]);
  const [loadingTopics, setLoadingTopics] = useState(true);
  const [topicsError, setTopicsError] = useState('');

  // Notes state
  const [noteTopicKey, setNoteTopicKey] = useState('');
  const [noteCategory, setNoteCategory] = useState('');
  const [noteBn, setNoteBn] = useState('');
  const [tricksText, setTricksText] = useState('');
  const [trapsText, setTrapsText] = useState('');
  const [resourcesText, setResourcesText] = useState('');
  const [noteStatus, setNoteStatus] = useState<'draft' | 'published'>('draft');
  const [lowReviewed, setLowReviewed] = useState(false);
  const [noteLoading, setNoteLoading] = useState(false);
  const [noteError, setNoteError] = useState('');
  const [loadedNote, setLoadedNote] = useState<{ noteBn: string; status: string } | null>(null);
  const noteReqRef = useRef(0);

  useEffect(() => {
    setLowReviewed(false);
  }, [noteTopicKey, noteCategory]);
  const [savingNote, setSavingNote] = useState(false);

  // Practice state
  const [pQuestion, setPQuestion] = useState('');
  const [pOptions, setPOptions] = useState(['', '', '', '']);
  const [pCorrect, setPCorrect] = useState(0);
  const [pExplanation, setPExplanation] = useState('');
  const [pTopicKey, setPTopicKey] = useState('');
  const [pCategory, setPCategory] = useState('');
  const [pDifficulty, setPDifficulty] = useState('medium');
  const [queueStatus, setQueueStatus] = useState<'draft' | 'reviewed' | 'published'>('draft');
  const [queue, setQueue] = useState<any[]>([]);

  // Confidence-review state
  const [confTopicKey, setConfTopicKey] = useState('');
  const [confItems, setConfItems] = useState<any[]>([]);
  const [confChecked, setConfChecked] = useState<Record<string, boolean>>({});
  const [confSummary, setConfSummary] = useState<{ totalLow: number; reviewedLow: number; unreviewedLow: number } | null>(null);
  const [savingConf, setSavingConf] = useState(false);

  // Explain state
  const [explainTopicKey, setExplainTopicKey] = useState('');
  const [missing, setMissing] = useState<any[]>([]);
  const [explainDrafts, setExplainDrafts] = useState<Record<string, string>>({});

  const loadTopics = useCallback(async () => {
    setLoadingTopics(true);
    setTopicsError('');
    try {
      const json = await apiGet('/api/admin/prepare?mode=topics');
      setTopics(json.topics || []);
      if ((json.topics || []).length && !noteTopicKey) {
        const first = json.topics[0];
        setNoteTopicKey(first.topicKey);
        setNoteCategory(first.noteCategorySlug || '');
        setPTopicKey(first.topicKey);
        setExplainTopicKey(first.topicKey);
        setConfTopicKey(first.topicKey);
      }
    } catch (e: any) {
      setTopics([]);
      setTopicsError(e.message || 'টপিক তালিকা লোড করা যায়নি');
      toast.error(e.message);
    } finally {
      setLoadingTopics(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    loadTopics();
  }, [loadTopics]);

  const loadNote = useCallback(async () => {
    if (!noteTopicKey) return;
    const reqId = ++noteReqRef.current;
    setNoteLoading(true);
    setNoteError('');
    try {
      const json = await apiGet(
        `/api/admin/prepare?mode=note&topicKey=${encodeURIComponent(noteTopicKey)}&categorySlug=${encodeURIComponent(noteCategory)}`
      );
      if (reqId !== noteReqRef.current) return;
      const n = json.note;
      setLoadedNote(n ? { noteBn: n.noteBn || '', status: n.status || 'draft' } : null);
      setNoteBn(n?.noteBn || '');
      setTricksText((n?.tricks || []).join('\n'));
      setTrapsText((n?.traps || []).join('\n'));
      setResourcesText((n?.linkedResources || []).map((r: any) => `${r.labelBn} | ${r.url}`).join('\n'));
      setNoteStatus(n?.status === 'published' ? 'published' : 'draft');
    } catch (e: any) {
      if (reqId !== noteReqRef.current) return;
      setNoteError(e.message || 'নোট লোড করা যায়নি');
      setLoadedNote(null);
      // Never keep another topic's text in the form after a failed load.
      setNoteBn('');
      setTricksText('');
      setTrapsText('');
      setResourcesText('');
      setNoteStatus('draft');
      toast.error(e.message);
    } finally {
      if (reqId === noteReqRef.current) setNoteLoading(false);
    }
  }, [noteTopicKey, noteCategory]);

  useEffect(() => {
    if (tab === 'notes') loadNote();
  }, [tab, loadNote]);

  const selectNoteTopic = (key: string) => {
    setNoteTopicKey(key);
    const t = topics.find((x) => x.topicKey === key);
    setNoteCategory(t?.noteCategorySlug || '');
  };

  const loadQueue = useCallback(async () => {
    try {
      const json = await apiGet(`/api/admin/prepare?mode=practice&reviewStatus=${queueStatus}`);
      setQueue(json.items || []);
    } catch (e: any) {
      toast.error(e.message);
    }
  }, [queueStatus]);

  useEffect(() => {
    if (tab === 'practice') loadQueue();
  }, [tab, loadQueue]);

  const loadMissing = useCallback(async () => {
    if (!explainTopicKey) return;
    try {
      const json = await apiGet(
        `/api/admin/prepare?mode=missing-explanations&topicKey=${encodeURIComponent(explainTopicKey)}`
      );
      setMissing(json.items || []);
      setExplainDrafts({});
    } catch (e: any) {
      toast.error(e.message);
    }
  }, [explainTopicKey]);

  useEffect(() => {
    if (tab === 'explain') loadMissing();
  }, [tab, loadMissing]);

  const loadConfidence = useCallback(async () => {
    if (!confTopicKey) return;
    try {
      const json = await apiGet(
        `/api/admin/prepare?mode=low-confidence&topicKey=${encodeURIComponent(confTopicKey)}`
      );
      const items = json.items || [];
      setConfItems(items);
      setConfSummary({ totalLow: json.totalLow || 0, reviewedLow: json.reviewedLow || 0, unreviewedLow: json.unreviewedLow || 0 });
      const checked: Record<string, boolean> = {};
      for (const it of items) checked[it.sourceId] = Boolean(it.reviewed);
      setConfChecked(checked);
    } catch (e: any) {
      toast.error(e.message);
    }
  }, [confTopicKey]);

  useEffect(() => {
    if (tab === 'confidence') loadConfidence();
  }, [tab, loadConfidence]);

  const saveConfidence = async () => {
    setSavingConf(true);
    try {
      await apiPost({
        action: 'mark-confidence-reviewed',
        sourceIds: confItems.map((it) => it.sourceId),
        reviewedIds: confItems.filter((it) => confChecked[it.sourceId]).map((it) => it.sourceId),
      });
      toast.success('কনফিডেন্স রিভিউ সেভ করা হয়েছে');
      loadConfidence();
      loadTopics();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSavingConf(false);
    }
  };

  const saveNote = async () => {
    if (!noteTopicKey || noteLoading) return;
    if (noteError) {
      toast.error('নোট লোড না হওয়া পর্যন্ত সেভ করা যাবে না — আগে আবার লোড করুন');
      return;
    }
    const original = loadedNote;
    if (original?.status === 'published') {
      if (!noteBn.trim()) {
        toast.error('প্রকাশিত নোটের লেখা খালি করে সেভ করা যাবে না — আগে নোটটি অপ্রকাশিত করুন');
        return;
      }
      if (noteStatus === 'draft' && !window.confirm('প্রকাশিত নোট ড্রাফট করতে চান? পাবলিক পেজ থেকে সরে যাবে।')) {
        return;
      }
      if (noteBn.trim() !== original.noteBn.trim() && !window.confirm('প্রকাশিত নোটের লেখা বদলাতে চান?')) {
        return;
      }
    }

    setSavingNote(true);
    try {
      const linkedResources = resourcesText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .map((l) => {
          const [labelBn, url] = l.split('|').map((x) => x.trim());
          return { labelBn: labelBn || '', url: url || '' };
        })
        .filter((r) => r.labelBn && r.url);
      await apiPost({
        action: 'save-note',
        topicKey: noteTopicKey,
        categorySlug: noteCategory || null,
        noteBn,
        tricks: tricksText,
        traps: trapsText,
        linkedResources,
        status: noteStatus,
        lowConfidenceReviewed: lowReviewed,
        confirmOverwrite: original?.status === 'published' && noteBn.trim() !== original.noteBn.trim(),
        confirmUnpublish: noteStatus === 'draft',
      });
      toast.success(noteStatus === 'published' ? 'নোট প্রকাশ করা হয়েছে' : 'ড্রাফট সেভ করা হয়েছে');
      await loadNote();
      loadTopics();
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setSavingNote(false);
    }
  };

  const createPractice = async () => {
    try {
      await apiPost({
        action: 'create-practice',
        question: pQuestion,
        options: pOptions,
        correctIndex: pCorrect,
        explanationBn: pExplanation,
        topicKey: pTopicKey,
        categorySlug: pCategory || null,
        difficulty: pDifficulty,
      });
      toast.success('অনুশীলনী প্রশ্ন ড্রাফট হিসেবে যুক্ত হয়েছে — রিভিউ সারিতে দেখুন');
      setPQuestion('');
      setPOptions(['', '', '', '']);
      setPExplanation('');
      if (queueStatus === 'draft') loadQueue();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const practiceAction = async (sourceId: string, action: string) => {
    if (action === 'reject-practice' && !window.confirm('এই ড্রাফট প্রশ্নটি সত্যিই মুছে ফেলবে?')) return;
    try {
      await apiPost({ action, sourceId });
      toast.success('আপডেট হয়েছে');
      loadQueue();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const saveExplanation = async (sourceId: string) => {
    try {
      await apiPost({ action: 'set-explanation', sourceId, explanationBn: explainDrafts[sourceId] || '' });
      toast.success('ব্যাখ্যা সেভ করা হয়েছে');
      loadMissing();
    } catch (e: any) {
      toast.error(e.message);
    }
  };

  const topicOptions = (
    <>
      <option value="">
        {loadingTopics ? 'টপিক তালিকা লোড হচ্ছে…' : topicsError ? 'টপিক তালিকা লোড হয়নি' : 'টপিক বাছাই করুন'}
      </option>
      {topics.map((t) => (
        <option key={t.topicKey} value={t.topicKey}>
          {t.labelBn} ({t.subjectLabelBn}) — {toBnDigits(t.questions)} প্রশ্ন · নোট: {t.noteStatus === 'published' ? 'প্রকাশিত' : t.noteStatus === 'draft' ? 'ড্রাফট' : 'নেই'}{(t.lowConfidenceCount ?? 0) > 0 ? ` · লো-কনফিডেন্স ${toBnDigits(t.lowConfidenceCount)}টা` : ''}
        </option>
      ))}
    </>
  );

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: 'notes', label: 'টপিক নোট' },
            { key: 'practice', label: 'অনুশীলনী প্রশ্ন ও রিভিউ' },
            { key: 'explain', label: 'ব্যাখ্যা পূরণ' },
            { key: 'confidence', label: 'লো-কনফিডেন্স রিভিউ' },
          ] as Array<{ key: Tab; label: string }>
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={`text-sm font-bold px-4 py-2 rounded-xl border ${
              tab === t.key ? 'bg-[#0F766E] text-white border-[#0F766E]' : 'bg-white text-slate-700 border-slate-300 hover:border-[#0F766E]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loadingTopics && (
        <div className="space-y-2" aria-busy="true" aria-label="টপিক তালিকা লোড হচ্ছে">
          <div className="h-4 w-48 animate-pulse rounded bg-slate-200" />
          <div className="h-10 w-full animate-pulse rounded-xl bg-slate-100" />
        </div>
      )}

      {!loadingTopics && topicsError && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          <p className="m-0 font-bold">টপিক তালিকা লোড করা যায়নি</p>
          <p className="m-0 mt-1 text-xs">{topicsError}</p>
          <button
            type="button"
            onClick={loadTopics}
            className="mt-2 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-700"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      )}

      {!loadingTopics && !topicsError && topics.length === 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          এখনো কোনো টপিক পাওয়া যায়নি — প্রশ্ন ব্যাংকে টপিক ট্যাগযুক্ত প্রশ্ন যোগ হলে এখানে দেখা যাবে।
        </div>
      )}

      {tab === 'notes' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="note-topic">টপিক (ফ্রিকোয়েন্সি ক্রমে)</label>
              <select id="note-topic" className={inputCls} value={noteTopicKey} onChange={(e) => selectNoteTopic(e.target.value)}>
                {topicOptions}
              </select>
            </div>
            <div>
              <label className={labelCls} htmlFor="note-cat">ক্যাটাগরি ভ্যারিয়েন্ট</label>
              <select id="note-cat" className={inputCls} value={noteCategory} onChange={(e) => setNoteCategory(e.target.value)}>
                {CATEGORY_OPTIONS.map((c) => (
                  <option key={c.slug} value={c.slug}>{c.label}</option>
                ))}
              </select>
            </div>
          </div>

          {noteLoading ? (
            <div className="space-y-2" aria-busy="true" aria-label="নোট লোড হচ্ছে">
              <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
              <div className="h-24 w-full animate-pulse rounded-xl bg-slate-100" />
            </div>
          ) : noteError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              <p className="m-0 font-bold">নোট লোড করা যায়নি</p>
              <p className="m-0 mt-1 text-xs">{noteError}</p>
              <button type="button" onClick={loadNote} className="mt-2 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-xs font-bold text-rose-700">
                আবার লোড করুন
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2 text-[11px]">
              {loadedNote ? (
                <span className={`rounded-full border px-2.5 py-0.5 font-black ${loadedNote.status === 'published' ? 'border-emerald-200 bg-emerald-50 text-emerald-800' : 'border-amber-200 bg-amber-50 text-amber-800'}`}>
                  {loadedNote.status === 'published' ? 'প্রকাশিত নোট (DB)' : 'ড্রাফট নোট (DB)'}
                </span>
              ) : (
                <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-black text-slate-500">
                  এই টপিক/ভ্যারিয়েন্টে নোট নেই
                </span>
              )}
              <span className="text-slate-400">
                {noteCategory ? `ভ্যারিয়েন্ট: ${CATEGORY_OPTIONS.find((c) => c.slug === noteCategory)?.label || noteCategory}` : 'শেয়ার্ড নোট'}
              </span>
            </div>
          )}

          <fieldset disabled={noteLoading || Boolean(noteError)} className="m-0 min-w-0 space-y-4 border-0 p-0">
          <div>
            <label className={labelCls} htmlFor="note-body">
              নোট (বাংলায়) — কাঠামো: সারসংক্ষেপ → মূল নিয়ম/তথ্য → উদাহরণ
            </label>
            <textarea id="note-body" className={`${inputCls} min-h-[180px] leading-relaxed`} value={noteBn} onChange={(e) => setNoteBn(e.target.value)} placeholder="এখানে টপিকের নোট লিখুন…" />
          </div>
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label className={labelCls} htmlFor="note-tricks">মনে রাখার ট্রিকস (এক লাইনে একটা)</label>
              <textarea id="note-tricks" className={`${inputCls} min-h-[90px]`} value={tricksText} onChange={(e) => setTricksText(e.target.value)} />
            </div>
            <div>
              <label className={labelCls} htmlFor="note-traps">সাধারণ ফাঁদ (এক লাইনে একটা)</label>
              <textarea id="note-traps" className={`${inputCls} min-h-[90px]`} value={trapsText} onChange={(e) => setTrapsText(e.target.value)} />
            </div>
          </div>
          <div>
            <label className={labelCls} htmlFor="note-resources">সম্পর্কিত উপকরণ (label | url, এক লাইনে একটা)</label>
            <textarea id="note-resources" className={`${inputCls} min-h-[70px]`} value={resourcesText} onChange={(e) => setResourcesText(e.target.value)} placeholder="বাংলা বাগধারা ভান্ডার | /bangla/baghdhara" />
          </div>
          {(topics.find((t) => t.topicKey === noteTopicKey)?.lowConfidenceCount ?? 0) > 0 && (
            <div className="rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-3">
              <p className="m-0 text-sm text-amber-900 leading-relaxed">
                এই টপিকে {toBnDigits(topics.find((t) => t.topicKey === noteTopicKey)?.lowConfidenceCount || 0)}টা লো-কনফিডেন্স ট্যাগের
                প্রশ্ন আছে। নোট প্রকাশের আগে সেগুলো human-review করে নিচের বাক্সে টিক দিন।
              </p>
              <label className="flex items-center gap-2 text-sm font-bold text-amber-950 mt-2 cursor-pointer">
                <input type="checkbox" checked={lowReviewed} onChange={(e) => setLowReviewed(e.target.checked)} className="accent-[#0F766E]" />
                লো-কনফিডেন্স প্রশ্নগুলো যাচাই করেছি
              </label>
            </div>
          )}
          <div className="flex flex-wrap items-end gap-3">
            <div>
              <label className={labelCls} htmlFor="note-status">স্ট্যাটাস</label>
              <select id="note-status" className={inputCls} value={noteStatus} onChange={(e) => setNoteStatus(e.target.value as any)}>
                <option value="draft">ড্রাফট (শুধু এখানে দেখা যাবে)</option>
                <option value="published">প্রকাশিত (সবার কাছে যাবে)</option>
              </select>
            </div>
            <button type="button" onClick={saveNote} disabled={savingNote || !noteTopicKey || noteLoading || Boolean(noteError)} className="rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-black px-5 py-2.5 disabled:opacity-60">
              {savingNote ? 'সেভ হচ্ছে…' : 'সেভ করুন'}
            </button>
          </div>
          </fieldset>
          <p className="m-0 text-[11px] text-slate-400 leading-relaxed">
            লেখার ক্রম = বৈশ্বিক ফ্রিকোয়েন্সি। লো-কনফিডেন্স ট্যাগওয়ালা টপিকের নোট প্রকাশের আগে প্রশ্নগুলো human-review করুন।
            AI ড্রাফট হলেও প্রকাশের আগে মানুষের অনুমোদন লাগবে।
          </p>
        </section>
      )}

      {tab === 'practice' && (
        <div className="space-y-5">
          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="m-0 text-sm font-black text-slate-900">নতুন অনুশীলনী প্রশ্ন (ড্রাফট হিসেবে যুক্ত হবে)</h3>
            <div>
              <label className={labelCls} htmlFor="pq">প্রশ্ন</label>
              <textarea id="pq" className={`${inputCls} min-h-[70px]`} value={pQuestion} onChange={(e) => setPQuestion(e.target.value)} />
            </div>
            <div className="grid sm:grid-cols-2 gap-2">
              {pOptions.map((opt, i) => (
                <label key={i} className="flex items-center gap-2">
                  <input type="radio" name="pq-correct" checked={pCorrect === i} onChange={() => setPCorrect(i)} className="accent-[#0F766E]" aria-label={`অপশন ${i + 1} সঠিক`} />
                  <input
                    className={inputCls}
                    value={opt}
                    onChange={(e) => setPOptions((p) => p.map((o, j) => (j === i ? e.target.value : o)))}
                    placeholder={`অপশন ${toBnDigits(i + 1)}`}
                  />
                </label>
              ))}
            </div>
            <div>
              <label className={labelCls} htmlFor="pq-exp">বাংলা ব্যাখ্যা (বাধ্যতামূলক)</label>
              <textarea id="pq-exp" className={`${inputCls} min-h-[70px]`} value={pExplanation} onChange={(e) => setPExplanation(e.target.value)} />
            </div>
            <div className="grid sm:grid-cols-3 gap-3">
              <div>
                <label className={labelCls} htmlFor="pq-topic">টপিক</label>
                <select id="pq-topic" className={inputCls} value={pTopicKey} onChange={(e) => setPTopicKey(e.target.value)}>{topicOptions}</select>
              </div>
              <div>
                <label className={labelCls} htmlFor="pq-cat">ক্যাটাগরি (ঐচ্ছিক)</label>
                <select id="pq-cat" className={inputCls} value={pCategory} onChange={(e) => setPCategory(e.target.value)}>
                  {CATEGORY_OPTIONS.map((c) => (
                    <option key={c.slug} value={c.slug}>{c.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls} htmlFor="pq-diff">কঠিনের মাত্রা</label>
                <select id="pq-diff" className={inputCls} value={pDifficulty} onChange={(e) => setPDifficulty(e.target.value)}>
                  <option value="easy">সহজ</option>
                  <option value="medium">মাঝারি</option>
                  <option value="hard">কঠিন</option>
                </select>
              </div>
            </div>
            <button type="button" onClick={createPractice} className="rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-black px-5 py-2.5">
              ড্রাফট হিসেবে যোগ করুন
            </button>
            <p className="m-0 text-[11px] text-slate-400">
              অনুশীলনী প্রশ্নে কখনো exam tag যুক্ত হবে না; টপিক টেস্টে সর্বোচ্চ ৩০% অনুশীলনী প্রশ্ন মিশবে (প্রকাশিত হলে)।
            </p>
          </section>

          <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="m-0 text-sm font-black text-slate-900">রিভিউ সারি</h3>
              {(['draft', 'reviewed', 'published'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setQueueStatus(s)}
                  className={`text-xs font-bold px-3 py-1.5 rounded-xl border ${queueStatus === s ? 'bg-[#0F766E] text-white border-[#0F766E]' : 'bg-white text-slate-700 border-slate-300'}`}
                >
                  {s === 'draft' ? 'ড্রাফট' : s === 'reviewed' ? 'রিভিউ করা' : 'প্রকাশিত'}
                </button>
              ))}
              <button type="button" onClick={loadQueue} className="text-xs font-bold text-[#0F766E] hover:underline">রিফ্রেশ</button>
            </div>
            {queue.length === 0 ? (
              <p className="m-0 text-sm text-slate-500">এই সারিতে কোনো প্রশ্ন নেই।</p>
            ) : (
              <div className="space-y-3">
                {queue.map((it) => (
                  <article key={it.sourceId} className="border border-slate-200 rounded-xl p-3.5">
                    <p className="m-0 text-sm font-bold text-slate-900">{it.question}</p>
                    <p className="m-0 mt-1 text-xs text-slate-500">
                      {it.topicLabelBn} · অপশন: {(it.options || []).join(' / ')} · সঠিক অপশন {toBnDigits((it.correctIndex ?? 0) + 1)}
                    </p>
                    {it.explanationBn && <p className="m-0 mt-1 text-xs text-slate-600">{it.explanationBn}</p>}
                    <div className="mt-2 flex flex-wrap gap-2">
                      {it.reviewStatus === 'draft' && (
                        <button type="button" onClick={() => practiceAction(it.sourceId, 'review-practice')} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#C5A880]/25 border border-[#C5A880]/60 text-[#7a5f36]">রিভিউ করা হিসেবে চিহ্নিত করুন</button>
                      )}
                      {it.reviewStatus !== 'published' && (
                        <button type="button" onClick={() => practiceAction(it.sourceId, 'publish-practice')} className="text-xs font-bold px-3 py-1.5 rounded-lg bg-[#0F766E] text-white">প্রকাশ করুন</button>
                      )}
                      {it.reviewStatus === 'published' && (
                        <button type="button" onClick={() => practiceAction(it.sourceId, 'unpublish-practice')} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-slate-300 text-slate-700">অপ্রকাশিত করুন</button>
                      )}
                      {it.reviewStatus !== 'published' && (
                        <button type="button" onClick={() => practiceAction(it.sourceId, 'reject-practice')} className="text-xs font-bold px-3 py-1.5 rounded-lg border border-rose-300 text-rose-700">বাদ দাও (মুছো)</button>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {tab === 'confidence' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="grid sm:grid-cols-[1fr_auto] gap-3 items-end">
            <div>
              <label className={labelCls} htmlFor="conf-topic">টপিক (লো-কনফিডেন্স প্রশ্নসহ)</label>
              <select id="conf-topic" className={inputCls} value={confTopicKey} onChange={(e) => setConfTopicKey(e.target.value)}>
                <option value="">টপিক বাছাই করুন</option>
                {topics
                  .filter((t) => (t.lowConfidenceCount ?? 0) > 0 || (t.lowConfidenceReviewedCount ?? 0) > 0)
                  .map((t) => (
                    <option key={t.topicKey} value={t.topicKey}>
                      {t.labelBn} — যাচাই বাকি {toBnDigits(t.lowConfidenceCount || 0)}টা · হয়েছে {toBnDigits(t.lowConfidenceReviewedCount || 0)}টা
                    </option>
                  ))}
              </select>
            </div>
            <button type="button" onClick={loadConfidence} className="rounded-xl border border-slate-300 text-sm font-bold px-4 py-2 bg-white">খোঁজো</button>
          </div>

          {confSummary && (
            <p className="m-0 text-sm text-slate-600">
              এই টপিকে মোট {toBnDigits(confSummary.totalLow)}টা লো-কনফিডেন্স প্রশ্ন · যাচাই হয়েছে{' '}
              <strong className="text-[#0F766E]">{toBnDigits(confSummary.reviewedLow)}টা</strong> · বাকি{' '}
              <strong className="text-amber-700">{toBnDigits(confSummary.unreviewedLow)}টা</strong>
            </p>
          )}
          <p className="m-0 text-[11px] text-slate-400 leading-relaxed">
            প্রতিটি প্রশ্ন দেখে টপিক ট্যাগ ঠিক আছে কিনা নিশ্চিত হয়ে টিক দাও। বাকি থাকলে ওই টপিকের নোট প্রকাশ আটকে থাকবে।
          </p>

          {confItems.length === 0 ? (
            <p className="m-0 text-sm text-slate-500">এই টপিকে লো-কনফিডেন্স প্রশ্ন নেই।</p>
          ) : (
            <div className="space-y-2">
              {confItems.map((it) => (
                <label key={it.sourceId} className="flex items-start gap-3 border border-slate-200 rounded-xl p-3.5 cursor-pointer hover:border-[#C5A880]">
                  <input
                    type="checkbox"
                    checked={Boolean(confChecked[it.sourceId])}
                    onChange={(e) => setConfChecked((p) => ({ ...p, [it.sourceId]: e.target.checked }))}
                    className="mt-1 accent-[#0F766E]"
                    aria-label="যাচাই হয়েছে"
                  />
                  <span className="flex-1 min-w-0">
                    <span className="block text-sm font-bold text-slate-900">{it.question}</span>
                    <span className="block text-[11px] text-slate-400 mt-0.5">
                      {it.exam} {it.year ? `(${toBnDigits(it.year)})` : ''} · {it.sourceId}
                      {it.reviewed ? ' · আগে যাচাই করা' : ''}
                    </span>
                  </span>
                </label>
              ))}
              <button
                type="button"
                onClick={saveConfidence}
                disabled={savingConf}
                className="rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-black px-5 py-2.5 disabled:opacity-60"
              >
                {savingConf ? 'সেভ হচ্ছে…' : 'রিভিউ সেভ করুন'}
              </button>
            </div>
          )}
        </section>
      )}

      {tab === 'explain' && (
        <section className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
          <div className="grid sm:grid-cols-[1fr_auto] gap-3 items-end">
            <div>
              <label className={labelCls} htmlFor="ex-topic">টপিক (ব্যাখ্যাহীন বিগত প্রশ্ন)</label>
              <select id="ex-topic" className={inputCls} value={explainTopicKey} onChange={(e) => setExplainTopicKey(e.target.value)}>{topicOptions}</select>
            </div>
            <button type="button" onClick={loadMissing} className="rounded-xl border border-slate-300 text-sm font-bold px-4 py-2 bg-white">খোঁজো</button>
          </div>
          {missing.length === 0 ? (
            <p className="m-0 text-sm text-slate-500">এই টপিকে ব্যাখ্যাহীন প্রকাশযোগ্য প্রশ্ন নেই (বা এখনো লোড হয়নি)।</p>
          ) : (
            <div className="space-y-3">
              {missing.map((it) => (
                <article key={it.sourceId} className="border border-slate-200 rounded-xl p-3.5">
                  <p className="m-0 text-sm font-bold text-slate-900">{it.question}</p>
                  <p className="m-0 mt-0.5 text-[11px] text-slate-400">{it.exam} {it.year ? `(${toBnDigits(it.year)})` : ''} · {it.sourceId}</p>
                  <textarea
                    className={`${inputCls} mt-2 min-h-[60px]`}
                    value={explainDrafts[it.sourceId] || ''}
                    onChange={(e) => setExplainDrafts((p) => ({ ...p, [it.sourceId]: e.target.value }))}
                    placeholder="বাংলা ব্যাখ্যা লিখুন…"
                  />
                  <button type="button" onClick={() => saveExplanation(it.sourceId)} className="mt-2 text-xs font-bold px-3 py-1.5 rounded-lg bg-[#0F766E] text-white">
                    ব্যাখ্যা সেভ করুন
                  </button>
                </article>
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
