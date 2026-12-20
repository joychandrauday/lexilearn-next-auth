'use client';

import React, { useState } from 'react';
import axios from 'axios';
import { Button, Input, Select, Spin, Tag } from 'antd';
import { SaveOutlined, ThunderboltOutlined } from '@ant-design/icons';
import { toast } from 'sonner';

interface ParsedItem {
  question: string;
  options: string[];
  correctAnswer: string;
  explanation: string;
  exam?: string;
  topic?: string;
}

const EXAM_OPTIONS = [
  { label: 'বিসিএস (BCS)', value: 'bcs' },
  { label: 'ব্যাংক (Bank)', value: 'bank' },
  { label: 'প্রাইমারি শিক্ষক', value: 'primary' },
  { label: 'নিবন্ধন (NTRCA)', value: 'ntrca' },
];

const SAMPLE = `1. What is the synonym of 'Competent'?
(A) Capable
(B) Inept
(C) Careless
(D) Sluggish
Ans: (A) Capable. ব্যাখ্যা: Competent অর্থ যোগ্য বা দক্ষ।

2. The idiom 'A cock and bull story' means:
(A) A true story
(B) An absurd tale
(C) A children story
(D) A wildlife documentary
Ans: (B) An absurd tale. ব্যাখ্যা: আজগুবি গল্প।`;

/** The one AI past-paper importer. Used by /admin/importer only. */
export default function AiImporter() {
  const [rawText, setRawText] = useState('');
  const [exam, setExam] = useState('bcs');
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [parsed, setParsed] = useState<ParsedItem[]>([]);

  const empty = !rawText.trim();

  const handleParse = async () => {
    if (empty || loading) return;
    setLoading(true);
    setParsed([]);
    try {
      const res = await axios.post('/api/admin/import', { rawText, exam, saveDirectly: false });
      if (res.data.success && res.data.questions?.length > 0) {
        setParsed(res.data.questions);
        toast.success(`${res.data.questions.length}টি প্রশ্ন পার্স হয়েছে — নিচে দেখে সেভ করুন`);
      } else {
        toast.error(res.data.message || 'প্রশ্ন পার্স করা সম্ভব হয়নি');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'AI পার্সারে ত্রুটি হয়েছে');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!parsed.length || saving) return;
    setSaving(true);
    try {
      const res = await axios.post('/api/admin/import', {
        questions: parsed,
        exam,
        saveDirectly: true,
      });
      if (res.data.success) {
        toast.success(`${res.data.savedCount ?? parsed.length}টি এন্ট্রি সেভ হয়েছে`);
        setParsed([]);
        setRawText('');
      } else {
        toast.error(res.data.message || 'সেভ করা যায়নি');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'ডাটাবেজে সেভ করতে সমস্যা হয়েছে');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <section className="rounded-3xl border border-[#E7DFD0] bg-[#FBF7EF] p-6 sm:p-8">
        <h1 className="m-0 flex items-center gap-2 text-xl font-black text-slate-900 sm:text-2xl">
          <ThunderboltOutlined className="text-[#B8860B]" />
          বিগত প্রশ্ন ইম্পোর্টার
        </h1>
        <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-slate-600">
          যেকোনো বিসিএস, ব্যাংক বা প্রাইমারি পরীক্ষার কাঁচা প্রশ্ন পেস্ট করুন। AI অপশন, সঠিক উত্তর,
          ব্যাখ্যা ও টপিক আলাদা করে দেখাবে — আপনি যাচাই করে তারপর সেভ করবেন।
        </p>
      </section>

      <section className="rounded-3xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-3 flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <label htmlFor="raw-exam-text" className="text-sm font-bold text-slate-700">
            কাঁচা প্রশ্ন পেস্ট করুন
          </label>
          <div className="flex items-center gap-2">
            <Select value={exam} onChange={setExam} className="w-36" options={EXAM_OPTIONS} />
            <Button size="small" onClick={() => setRawText(SAMPLE)} className="text-xs font-bold">
              নমুনা বসান
            </Button>
          </div>
        </div>

        <Input.TextArea
          id="raw-exam-text"
          rows={8}
          value={rawText}
          onChange={(e) => setRawText(e.target.value)}
          placeholder="এখানে পরীক্ষার প্রশ্নাবলি পেস্ট করুন…"
          className="mb-4 rounded-2xl border-slate-200 p-4 font-mono text-sm"
        />

        <div className="flex flex-wrap items-center justify-end gap-3">
          <span className="mr-auto text-[11px] text-slate-400">
            {empty ? 'পার্স করতে আগে প্রশ্ন পেস্ট করুন' : `${rawText.length} অক্ষর`}
          </span>
          <Button
            type="primary"
            size="large"
            loading={loading}
            disabled={empty}
            icon={<ThunderboltOutlined />}
            onClick={handleParse}
            className="h-11 rounded-xl border-none bg-[#0F766E] px-6 font-bold hover:!bg-[#115E59]"
          >
            AI দিয়ে পার্স করুন
          </Button>
        </div>
      </section>

      {loading && (
        <div className="rounded-3xl border border-slate-200 bg-white py-16 text-center">
          <Spin size="large" />
          <p className="mt-4 text-sm font-bold text-slate-500">AI প্রশ্নগুলো বিশ্লেষণ করছে…</p>
        </div>
      )}

      {parsed.length > 0 && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D9C9A3] bg-[#FBF7EF] p-4">
            <span className="text-sm font-bold text-slate-800">
              পার্স সম্পন্ন: {parsed.length}টি প্রশ্ন
            </span>
            <Button
              type="primary"
              icon={<SaveOutlined />}
              loading={saving}
              onClick={handleSave}
              className="rounded-xl bg-[#0F766E] font-bold hover:!bg-[#115E59]"
            >
              যাচাই করে সেভ করুন
            </Button>
          </div>

          {parsed.map((q, idx) => (
            <article key={idx} className="rounded-2xl border border-slate-200 bg-white p-5">
              <div className="mb-2 flex items-start justify-between gap-2">
                <h3 className="m-0 text-base font-bold text-slate-800">
                  {idx + 1}. {q.question}
                </h3>
                <Tag color="cyan" className="text-[10px] font-bold uppercase">
                  {q.topic || 'General'}
                </Tag>
              </div>
              <div className="my-3 grid gap-2 text-xs sm:grid-cols-2">
                {q.options?.map((opt, i) => (
                  <span
                    key={i}
                    className={`rounded-lg border p-2 font-medium ${
                      opt === q.correctAnswer
                        ? 'border-emerald-300 bg-emerald-50 font-bold text-emerald-800'
                        : 'border-slate-200 bg-slate-50 text-slate-700'
                    }`}
                  >
                    {opt} {opt === q.correctAnswer && '✓ (সঠিক)'}
                  </span>
                ))}
              </div>
              {q.explanation && (
                <p className="m-0 rounded-xl border border-slate-100 bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-500">
                  <strong className="text-slate-700">ব্যাখ্যা:</strong> {q.explanation}
                </p>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
