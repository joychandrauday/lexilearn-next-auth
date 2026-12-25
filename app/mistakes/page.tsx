'use client';

import React, { useEffect, useState, useCallback, useRef } from 'react';
import Link from 'next/link';
import axios from 'axios';
import { useSession } from 'next-auth/react';
import { Button, Tag, Spin, Tooltip, Empty } from 'antd';
import {
  SafetyCertificateOutlined,
  CheckCircleOutlined,
  ReloadOutlined,
  SoundOutlined,
  WarningOutlined,
  DeleteOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { motion } from 'framer-motion';
import { toast } from 'sonner';
import { toBnDigits } from '../../lib/bn-digits';
import { trackGa4Event } from '../../lib/analytics/ga4';

interface IMistakeItem {
  _id: string;
  itemType: string;
  wordOrTitle: string;
  correctMeaning: string;
  userFailedAnswer?: string;
  failureCount: number;
  lastFailedAt: string;
  isResolved: boolean;
  exam?: string;
  questionSourceId?: string;
  topic?: string;
  isDue?: boolean;
  sm2?: { ease?: number; interval?: number; repetitions?: number; dueDate?: string };
}

export default function MistakeVaultPage() {
  const { data: session, status } = useSession();
  const [mistakes, setMistakes] = useState<IMistakeItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'unresolved' | 'resolved'>('unresolved');
  const [dueCount, setDueCount] = useState(0);
  const [tabCounts, setTabCounts] = useState({ unresolved: 0, resolved: 0 });
  const dueTrackedRef = useRef(false);

  const fetchMistakes = useCallback(async () => {
    if (!session?.user?.email) {
      setLoading(false);
      return;
    }

    setLoading(true);
    try {
      const res = await axios.get('/api/user/mistakes', {
        params: {
          user: session.user.email,
          resolved: activeTab === 'resolved',
        },
      });
      setMistakes(res.data.mistakes || []);
      const nextDue = res.data.dueCount || 0;
      setDueCount(nextDue);
      if (!dueTrackedRef.current && nextDue > 0) {
        dueTrackedRef.current = true;
        trackGa4Event('mistake_due_view', { due_count: nextDue, source: 'mistakes_vault' });
      }
      setTabCounts({
        unresolved: res.data.unresolvedCount || 0,
        resolved: res.data.resolvedCount || 0,
      });
    } catch {
      toast.error('ভুল ব্যাংক লোড করা যায়নি');
    } finally {
      setLoading(false);
    }
  }, [session, activeTab]);

  useEffect(() => {
    fetchMistakes();
  }, [fetchMistakes]);

  const toggleResolved = async (id: string, currentState: boolean) => {
    try {
      const res = await axios.patch('/api/user/mistakes', {
        id,
        isResolved: !currentState,
      });

      if (res.data.success) {
        if (!currentState) {
          trackGa4Event('mistake_review_complete', { action: 'resolved' });
        }
        toast.success(!currentState ? 'অভিনন্দন! ভুলটি শুধরে নেওয়া হয়েছে 🎉' : 'পুনরায় ভুল ব্যাংকে যোগ করা হয়েছে');
        fetchMistakes();
      }
    } catch {
      toast.error('স্ট্যাটাস পরিবর্তন করা সম্ভব হয়নি');
    }
  };

  const review = async (id: string, rating: 'again' | 'hard' | 'good' | 'easy') => {
    try {
      const res = await axios.patch('/api/user/mistakes', { id, rating });
      if (res.data.success) {
        trackGa4Event('mistake_review', { rating });
        if (dueCount <= 1) {
          trackGa4Event('mistake_review_complete', { action: 'due_queue_cleared' });
        }
        const due = res.data.data?.sm2?.dueDate;
        toast.success(
          due
            ? `রিভিউ শিডিউল আপডেট হয়েছে — পরেরবার ${new Date(due).toLocaleDateString('bn-BD')}`
            : 'রিভিউ শিডিউল আপডেট হয়েছে'
        );
        fetchMistakes();
      }
    } catch {
      toast.error('রিভিউ সেভ করা যায়নি');
    }
  };

  const playTTS = (text: string) => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'en-US';
      u.rate = 0.9;
      window.speechSynthesis.speak(u);
    }
  };

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 font-sans">
      {/* Banner */}
      <div className="bg-cream rounded-3xl p-8 mb-6 border border-line shadow-sm flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <span className="bg-primary-tint text-primary text-xs font-bold px-3 py-1 rounded-full uppercase tracking-wider mb-2 inline-block border border-teal-200">
            স্মার্ট এরর ব্যাংক • Mistake Vault
          </span>
          <h1 className="text-3xl md:text-4xl font-black mb-1 text-ink">ভুল ব্যাংক</h1>
          <p className="text-muted text-sm max-w-lg leading-relaxed font-normal">
            কুইজ ও ফ্ল্যাশ কার্ডে যে শব্দ বা প্রশ্নগুলো ভুল করেছেন, সেগুলো এখানে সংরক্ষিত থাকে।
            পরীক্ষার আগে এগুলো রিভিশন দিয়ে শতভাগ প্রস্তুতি নিশ্চিত করুন।
          </p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-line text-center min-w-[160px] space-y-2">
          <span className="text-xs text-muted font-bold block">আজ রিভিউ বাকি</span>
          <span className="text-3xl font-black text-primary block">
            {activeTab === 'unresolved' ? toBnDigits(dueCount) : '—'}
          </span>
          <span className="text-[10px] text-muted block">
            মোট অমীমাংসিত: {activeTab === 'unresolved' ? toBnDigits(mistakes.length) : '—'}
          </span>
          {dueCount > 0 && (
            <Link
              href="/mistakes/review"
              className="inline-block w-full rounded-xl bg-primary px-3 py-2 text-xs font-black text-white no-underline hover:bg-primary-dark"
            >
              রিভিশন সেশন শুরু করুন →
            </Link>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 bg-white p-2 rounded-2xl shadow-xs border border-gray-100 w-fit">
        <button
          onClick={() => setActiveTab('unresolved')}
          className={`px-5 py-2 rounded-xl text-sm font-bold transition-all ${
            activeTab === 'unresolved'
              ? 'bg-ink text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          সমাধান হয়নি ({toBnDigits(tabCounts.unresolved)})
        </button>
        <button
          onClick={() => setActiveTab('resolved')}
          className={`px-5 py-2 rounded-xl text-sm font-bold transition-all ${
            activeTab === 'resolved'
              ? 'bg-primary text-white shadow-sm'
              : 'text-gray-600 hover:bg-gray-100'
          }`}
        >
          আয়ত্ত হয়েছে ({toBnDigits(tabCounts.resolved)})
        </button>
      </div>

      {status === 'loading' ? (
        <div className="py-20 flex justify-center items-center">
          <Spin size="large" />
        </div>
      ) : !session?.user ? (
        <div className="bg-white rounded-3xl p-10 text-center border border-gray-100 shadow-sm">
          <SafetyCertificateOutlined className="text-5xl text-primary mb-3" />
          <h3 className="text-2xl font-black text-gray-800 mb-2">লগইন প্রয়োজন</h3>
          <p className="text-gray-500 text-sm mb-6 max-w-sm mx-auto">
            আপনার ব্যক্তিগত ভুল প্রশ্নগুলো সেভ রাখতে লগইন বা রেজিস্ট্রেশন করুন — স্কোর, স্ট্রিক আর নোটবুকও সেভ থাকবে।
          </p>
          <Button type="primary" href="/login" size="large" className="rounded-xl font-bold">
            লগইন / রেজিস্ট্রেশন করুন
          </Button>
        </div>
      ) : loading ? (
        <div className="py-20 flex justify-center items-center">
          <Spin size="large" />
        </div>
      ) : mistakes.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center border border-dashed border-gray-200">
          <CheckCircleOutlined className="text-5xl text-emerald-500 mb-3" />
          <h3 className="text-2xl font-black text-gray-800 mb-1">
            {activeTab === 'unresolved' ? 'কোনো অমীমাংসিত ভুল নেই!' : 'এখনও কোনো ভুল সংশোধন করেননি'}
          </h3>
          <p className="text-gray-500 text-sm max-w-md mx-auto mb-6">
            {activeTab === 'unresolved'
              ? 'দারুণ প্রস্তুতি! কুইজে যে প্রশ্নগুলো ভুল করবেন, সেগুলো এখানে রিভিশনের জন্য জমা হবে।'
              : 'ভুলগুলো পড়ে "আয়ত্ত হয়েছে" চিহ্নিত করলে এখানে দেখতে পাবেন।'}
          </p>
          <Button type="primary" href="/quiz" size="large" className="rounded-xl font-bold">
            কুইজ দিতে যান
          </Button>
        </div>
      ) : (
        <div className="space-y-3">
          {mistakes.map((item) => (
            <div
              key={item._id}
              className="bg-white rounded-2xl p-5 border border-gray-100 hover:border-rose-300 shadow-xs hover:shadow-md transition-all flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-lg font-black text-gray-900 capitalize">{item.wordOrTitle}</span>
                  <button
                    onClick={() => playTTS(item.wordOrTitle)}
                    className="p-1 text-gray-400 hover:text-rose-600 transition"
                  >
                    <SoundOutlined />
                  </button>
                  <Tag color="volcano" className="font-bold text-[11px] rounded-md m-0">
                    ভুল হয়েছে {item.failureCount} বার
                  </Tag>
                  <Tag color="cyan" className="uppercase font-bold text-[11px] rounded-md m-0">
                    {item.exam || 'BCS'}
                  </Tag>
                  {item.isDue ? (
                    <Tag color="red" className="font-bold text-[11px] rounded-md m-0">
                      আজ রিভিউ
                    </Tag>
                  ) : null}
                </div>

                <p className="text-sm text-emerald-800 font-bold bg-emerald-50/70 px-3 py-1.5 rounded-lg border border-emerald-100/80 mb-1 inline-block">
                  সঠিক অর্থ: {item.correctMeaning}
                </p>

                {item.userFailedAnswer && (
                  <p className="text-xs text-rose-500 font-medium m-0">
                    পূর্বে ভুল উত্তর দিয়েছিলেন: <span className="line-through">{item.userFailedAnswer}</span>
                  </p>
                )}
              </div>

              <div className="flex flex-col items-end gap-2 w-full sm:w-auto">
                {item.sm2?.dueDate ? (
                  <span className="text-[10px] text-gray-400 font-bold">
                    পরবর্তী রিভিউ: {new Date(item.sm2.dueDate).toLocaleDateString('bn-BD')}
                  </span>
                ) : null}
                {!item.isResolved ? (
                  <div className="flex gap-1">
                    {(
                      [
                        ['again', 'আবার', 'bg-rose-50 text-rose-700 border-rose-200'],
                        ['hard', 'কঠিন', 'bg-amber-50 text-amber-800 border-amber-200'],
                        ['good', 'ঠিক', 'bg-emerald-50 text-emerald-800 border-emerald-200'],
                        ['easy', 'সহজ', 'bg-cyan-50 text-cyan-800 border-cyan-200'],
                      ] as const
                    ).map(([rating, label, style]) => (
                      <Button
                        key={rating}
                        size="small"
                        onClick={() => review(item._id, rating)}
                        className={`rounded-lg font-bold text-[11px] ${style}`}
                      >
                        {label}
                      </Button>
                    ))}
                  </div>
                ) : null}
                <Button
                  onClick={() => toggleResolved(item._id, item.isResolved)}
                  className={`rounded-xl font-bold text-xs h-10 ${
                    item.isResolved
                      ? 'border-gray-300 text-gray-600'
                      : 'bg-emerald-50 text-emerald-800 border-emerald-200 hover:!bg-emerald-100'
                  }`}
                  icon={<CheckCircleOutlined className={item.isResolved ? '' : 'text-emerald-600'} />}
                >
                  {item.isResolved ? 'পুনরায় ভুল ব্যাংকে নিন' : 'আয়ত্ত হয়েছে ✓'}
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
