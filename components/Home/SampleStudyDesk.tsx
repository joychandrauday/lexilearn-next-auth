'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import {
  Brain,
  BookmarkCheck,
  BookOpen,
  Check,
  CheckCircle2,
  Loader2,
  MessageSquare,
  Plus,
  Printer,
  Send,
  Target,
  Volume2,
  XCircle,
} from 'lucide-react';
import { siteConfig } from '../../lib/config/site';
import { toBnDigits } from '../../lib/bn-digits';
import { askOwlAI } from '../../lib/ai/page-context';

const DEMO_TABS = [
  { id: 'reel', label: 'শব্দ ও বাগধারা', icon: BookOpen },
  { id: 'mcq', label: 'বিগত প্রশ্ন', icon: Target },
  { id: 'ai', label: 'প্রশ্নোত্তর সহায়ক', icon: MessageSquare },
  { id: 'notebook', label: 'নোট ও রিভিশন', icon: BookmarkCheck },
] as const;

const REEL_DEMOS = [
  {
    word: 'Candid',
    pos: 'Adjective',
    bangla: 'সরল, স্পষ্টবাদী, অকপট',
    meaning: 'Frank, outspoken, sincere, honest',
    mnemonic: 'Can + did -> যে যা করতে পারে তা কোনো দ্বিধা বা ভয় ছাড়া অকপটে সরাসরি বলে দেয়!',
    exams: ['৪৩তম বিসিএস', 'বাংলাদেশ ব্যাংক এডি'],
  },
  {
    word: 'Ubiquitous',
    pos: 'Adjective',
    bangla: 'সর্বব্যাপী, সর্বত্র বিরাজমান',
    meaning: 'Present, appearing, or found everywhere',
    mnemonic: 'Ubi (উবি) + quitous (কোথায়) -> যা সর্বত্র বা সব জায়গায় অনায়াসে পাওয়া যায়!',
    exams: ['৪২তম বিসিএস', 'সমন্বিত ৮ ব্যাংক অফিসার'],
  },
  {
    word: 'অকাল কুষ্মাণ্ড',
    pos: 'বাগধারা',
    bangla: 'অপদার্থ, অকেজো ব্যক্তি',
    meaning: 'Good for nothing / Worthless person',
    mnemonic: 'অকাল (অসময়ে) কুষ্মাণ্ড (চালকুমড়া) -> কোনো কাজে লাগে না, তাই অপদার্থ ব্যক্তি!',
    exams: ['৪০তম বিসিএস', 'প্রাথমিক শিক্ষক নিয়োগ'],
  },
];

const MCQ_DEMOS = [
  {
    exam: '৪৪তম বিসিএস প্রিলিমিনারি',
    topic: 'Subjunctive Mood',
    question: 'The doctor recommended that the patient ______ medicine regularly.',
    options: [
      { letter: 'A', text: 'takes', percent: 12 },
      { letter: 'B', text: 'take', percent: 76, correct: true },
      { letter: 'C', text: 'should take', percent: 8 },
      { letter: 'D', text: 'will take', percent: 4 },
    ],
    explanation:
      'কিছু বিশেষ Verb (recommend, demand, insist, require)-এর পর that ক্লজ থাকলে Subject যাই হোক না কেন Verb-এর সর্বদা Base Form (V1) বসে। কোনো s/es বা modal বসে না।',
  },
  {
    exam: '৪১তম বিসিএস ও ব্যাংক এডি',
    topic: 'Appropriate Preposition',
    question: 'A true patriot is never blind ______ the defects of his own country.',
    options: [
      { letter: 'A', text: 'of', percent: 14 },
      { letter: 'B', text: 'to', percent: 78, correct: true },
      { letter: 'C', text: 'for', percent: 5 },
      { letter: 'D', text: 'with', percent: 3 },
    ],
    explanation:
      'Blind of মানে চোখে অন্ধ (যেমন: blind of one eye), কিন্তু কোনো দোষ বা ত্রুটির প্রতি অন্ধ হওয়া বোঝালে সর্বদা "Blind to" বসে।',
  },
  {
    exam: '১০ম-৪৫তম বিসিএস প্রশ্নব্যাংক',
    topic: 'বাংলাদেশ সংবিধান',
    question: 'বাংলাদেশ সংবিধানের কোন অনুচ্ছেদে "আইনের দৃষ্টিতে সমতা" নিশ্চিত করা হয়েছে?',
    options: [
      { letter: 'A', text: 'অনুচ্ছেদ ১৯', percent: 6 },
      { letter: 'B', text: 'অনুচ্ছেদ ২৭', percent: 84, correct: true },
      { letter: 'C', text: 'অনুচ্ছেদ ২৯', percent: 7 },
      { letter: 'D', text: 'অনুচ্ছেদ ৩১', percent: 3 },
    ],
    explanation:
      'সংবিধানের ২৭ নম্বর অনুচ্ছেদে বলা হয়েছে: "সকল নাগরিক আইনের দৃষ্টিতে সমান এবং আইনের সমান আশ্রয় লাভের অধিকারী।" ২৯ নম্বর অনুচ্ছেদ হলো সরকারি নিয়োগে সমতা।',
  },
];

export default function SampleStudyDesk() {
  const [activeDemo, setActiveDemo] = useState<'reel' | 'mcq' | 'ai' | 'notebook'>('reel');
  const [reelIndex, setReelIndex] = useState(0);
  const [savedToNotebook, setSavedToNotebook] = useState(false);
  const [isPronouncing, setIsPronouncing] = useState(false);
  const [mcqIndex, setMcqIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [customAiQuery, setCustomAiQuery] = useState('');
  const [aiResponse, setAiResponse] = useState<string>(
    'Candid মানে সরল বা অকপট (Frank, Outspoken)। আর Cynical মানে মানুষের ভালো উদ্দেশ্যে সন্দেহপ্রবণ বা স্বার্থপর মনে করা (Distrustful)।\n\n• মনে রাখার কৌশল: Can-did -> যা পারে অকপটে সরাসরি বলে।\n• বিসিএস ট্র্যাপ: ৪৩তম বিসিএস-এ "A person who doubts human sincerity" প্রশ্নের উত্তর ছিল Cynical।'
  );
  const [aiLoading, setAiLoading] = useState(false);

  const handlePronounce = (text: string) => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = text.match(/[a-zA-Z]/) ? 'en-US' : 'bn-BD';
      utterance.rate = 0.9;
      utterance.onstart = () => setIsPronouncing(true);
      utterance.onend = () => setIsPronouncing(false);
      utterance.onerror = () => setIsPronouncing(false);
      window.speechSynthesis.speak(utterance);
    }
  };

  const handleAskLiveAi = async (presetPrompt?: string) => {
    const query = presetPrompt || customAiQuery.trim();
    if (!query || aiLoading) return;

    setAiLoading(true);
    try {
      const res = await fetch('/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          messages: [{ role: 'user', content: query }],
          pageContext: { route: '/', surface: 'home_demo' },
        }),
      });
      const data = await res.json();
      if (data?.success && data?.reply) {
        setAiResponse(data.reply);
      } else if (data?.message) {
        setAiResponse(data.message);
      }
    } catch {
      setAiResponse('দুঃখিত, সংযোগে সামান্য বিঘ্ন ঘটেছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setAiLoading(false);
    }
  };

  const triggerAIMentor = () => {
    askOwlAI({
      prompt: 'বিসিএস ও ব্যাংক প্রিলিমিনারি প্রস্তুতির জন্য একটি রিভিশন পরিকল্পনা দিন।',
      context: { route: '/', surface: 'home_demo' },
    });
  };

  const activeReel = REEL_DEMOS[reelIndex];
  const activeMcq = MCQ_DEMOS[mcqIndex];

  return (
    <section className="relative py-12 md:py-16 bg-[#FAF8F3] border-b border-[#C5A880]/40">
      <div className="relative max-w-5xl mx-auto px-4">
        <div className="text-center max-w-2xl mx-auto mb-8">
          <span className="inline-block text-[11px] font-bold uppercase tracking-wider text-[#0B5A54] bg-white border border-[#C5A880]/50 px-3 py-1 rounded-full mb-3">
            নমুনা অনুশীলন
          </span>
          <h2 className="text-2xl sm:text-4xl font-black text-[#1A2E2A] mb-2 tracking-tight">
            শব্দ, বিগত প্রশ্ন ও ব্যাখ্যা —{' '}
            <span className="text-[#0B5A54]">এক নজরে</span>
          </h2>
          <p className="text-xs sm:text-sm text-[#1A2E2A]/75 font-normal m-0">
            অ্যাকাউন্ট ছাড়াই নিচের ট্যাবগুলো থেকে একটি শব্দ কার্ড, বিগত প্রশ্ন বা টপিক-ভিত্তিক প্রশ্নোত্তর যাচাই করে দেখুন।
          </p>
        </div>

        {/* Segmented Study Tabs */}
        <div className="flex items-center justify-center mb-8">
          <div className="flex items-center gap-1.5 p-1.5 rounded-2xl bg-white border border-[#C5A880]/50 shadow-2xs overflow-x-auto no-scrollbar max-w-full">
            {DEMO_TABS.map((tab) => {
              const IconComp = tab.icon;
              const isActive = activeDemo === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveDemo(tab.id)}
                  className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-colors flex items-center gap-2 shrink-0 cursor-pointer border-0 ${
                    isActive
                      ? 'bg-[#0B5A54] text-[#FFF9EE]'
                      : 'bg-transparent text-[#1A2E2A]/75 hover:text-[#0B5A54] hover:bg-[#FAF8F3]'
                  }`}
                >
                  <IconComp className="w-4 h-4" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Sample Study Card Container */}
        <div className="max-w-2xl mx-auto">
          {activeDemo === 'reel' && (
            <div className="bg-white rounded-2xl border border-[#C5A880]/60 p-6 shadow-xs relative overflow-hidden">
              <div className="flex items-center justify-between mb-4 pb-3 border-b border-stone-100">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold text-[#0B5A54]">ভোকাবুলারি ও বাগধারা</span>
                  <span className="text-[11px] text-stone-500">
                    · {toBnDigits(reelIndex + 1)} / {toBnDigits(REEL_DEMOS.length)}
                  </span>
                </div>
                <Link href="/words" className="text-xs font-bold text-[#0B5A54] hover:underline no-underline">
                  সব শব্দ দেখুন &rarr;
                </Link>
              </div>

              <div className="bg-[#FAF8F3] p-5 rounded-xl border border-[#C5A880]/40 mb-4">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <span className="text-3xl sm:text-4xl font-black block tracking-tight text-stone-900">
                      {activeReel.word}
                    </span>
                    <span className="inline-block mt-1 text-[11px] font-bold px-2.5 py-0.5 rounded-md bg-white text-stone-700 border border-stone-200">
                      {activeReel.pos}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => handlePronounce(activeReel.word)}
                    disabled={isPronouncing}
                    className="w-9 h-9 rounded-full bg-[#0B5A54] hover:bg-[#0F766E] text-white border-0 shadow-xs flex items-center justify-center cursor-pointer disabled:opacity-60"
                    title="উচ্চারণ শুনুন"
                    aria-label="উচ্চারণ শুনুন"
                  >
                    <Volume2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2.5 text-xs sm:text-sm text-stone-700 pt-3 border-t border-[#C5A880]/30">
                  <div className="flex items-baseline gap-2">
                    <span className="font-bold text-stone-500 text-xs">বাংলা অর্থ:</span>
                    <span className="font-black text-stone-900 text-base">{activeReel.bangla}</span>
                  </div>

                  <div className="text-xs text-stone-600 font-medium">
                    <span className="font-bold text-stone-500 block text-[11px]">ইংরেজি অর্থ:</span>
                    {activeReel.meaning}
                  </div>

                  <div className="bg-amber-50/70 border border-amber-200/80 p-3 rounded-xl flex items-start gap-2 text-xs">
                    <Brain className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold text-stone-900 block text-[11px]">মনে রাখার কৌশল:</span>
                      <span className="text-stone-700 leading-snug">{activeReel.mnemonic}</span>
                    </div>
                  </div>

                  <div className="flex items-center flex-wrap gap-1.5 pt-1">
                    <span className="text-[11px] font-bold text-stone-500">বিগত পরীক্ষা:</span>
                    {activeReel.exams.map((ex, idx) => (
                      <span
                        key={idx}
                        className="text-[11px] font-semibold px-2 py-0.5 rounded-md bg-white text-stone-700 border border-stone-200"
                      >
                        {ex}
                      </span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={() => setSavedToNotebook(!savedToNotebook)}
                  className={`inline-flex items-center gap-1.5 font-bold text-xs rounded-xl h-9 px-4 cursor-pointer transition-colors ${
                    savedToNotebook
                      ? 'bg-emerald-50 text-[#0B5A54] border border-[#0B5A54]/40'
                      : 'bg-[#0B5A54] hover:bg-[#0F766E] text-white border-0'
                  }`}
                >
                  {savedToNotebook ? <Check className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  {savedToNotebook ? 'নোটবুকে সেভ হয়েছে' : 'নোটবুকে রাখুন'}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setReelIndex((prev) => (prev + 1) % REEL_DEMOS.length);
                    setSavedToNotebook(false);
                  }}
                  className="text-xs font-bold text-stone-700 bg-stone-100 hover:bg-stone-200 border-0 rounded-xl h-9 px-4 cursor-pointer"
                >
                  পরবর্তী শব্দ &rarr;
                </button>
              </div>

              <div className="flex items-center justify-center gap-1 mt-4">
                {REEL_DEMOS.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`ক্যাপসুল ${idx + 1}`}
                    onClick={() => {
                      setReelIndex(idx);
                      setSavedToNotebook(false);
                    }}
                    className="min-w-[28px] min-h-[28px] inline-flex items-center justify-center bg-transparent border-none cursor-pointer p-0"
                  >
                    <span
                      className={`block h-2 rounded-full transition-all ${
                        idx === reelIndex ? 'w-7 bg-emerald-600 shadow-sm' : 'w-2 bg-slate-300 hover:bg-emerald-500'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
          )}

          {activeDemo === 'mcq' && (
            <div className="bg-white rounded-2xl border border-[#C5A880]/60 p-6 shadow-xs relative overflow-hidden">
              <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-stone-100">
                <span className="bg-[#FAF8F3] text-[#0B5A54] border border-[#C5A880]/50 text-[11px] font-bold px-2.5 py-1 rounded-md">
                  {activeMcq.exam}
                </span>
                <span className="text-xs text-stone-500 font-semibold">{activeMcq.topic}</span>
              </div>

              <h3 className="font-bold text-sm sm:text-base text-slate-900 mb-4 leading-snug">
                &quot;{activeMcq.question}&quot;
              </h3>

              <div className="space-y-2 mb-4">
                {activeMcq.options.map((opt, idx) => {
                  const isSelected = selectedOption === idx;
                  const answered = selectedOption !== null;

                  let style = 'bg-white border-gray-200 text-gray-800 hover:border-emerald-500';
                  if (answered) {
                    if (opt.correct) {
                      style = 'bg-emerald-50 border-emerald-500 text-emerald-950 font-bold';
                    } else if (isSelected && !opt.correct) {
                      style = 'bg-rose-50 border-rose-400 text-rose-950 font-bold';
                    } else {
                      style = 'bg-gray-50 border-gray-200 text-gray-600';
                    }
                  }

                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setSelectedOption(idx)}
                      className={`w-full text-left p-3 rounded-xl border text-xs sm:text-sm transition-all relative overflow-hidden flex items-center justify-between cursor-pointer ${style}`}
                    >
                      <span className="relative z-10 flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-100 flex items-center justify-center text-[10px] font-bold text-gray-600">
                          {opt.letter}
                        </span>
                        <span>{opt.text}</span>
                      </span>

                      {answered && (
                        <div className="relative z-10 flex items-center gap-1.5 text-xs font-bold">
                          <span>{toBnDigits(opt.percent)}%</span>
                          {opt.correct ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-700" />
                          ) : isSelected ? (
                            <XCircle className="w-4 h-4 text-rose-500" />
                          ) : null}
                        </div>
                      )}

                      {answered && (
                        <div
                          className={`absolute left-0 top-0 bottom-0 ${
                            opt.correct ? 'bg-emerald-100/50' : isSelected ? 'bg-rose-100/40' : 'bg-gray-100/40'
                          }`}
                          style={{ width: `${opt.percent}%` }}
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {selectedOption !== null && (
                <div className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl text-xs text-emerald-950 leading-relaxed font-medium mb-3">
                  <span className="font-bold text-emerald-900 block mb-0.5">সঠিক উত্তরের ব্যাখ্যা:</span>
                  {activeMcq.explanation}
                </div>
              )}

              <div className="flex justify-between items-center text-xs text-gray-600 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setMcqIndex((prev) => (prev + 1) % MCQ_DEMOS.length);
                    setSelectedOption(null);
                  }}
                  className="text-emerald-700 font-bold hover:underline cursor-pointer bg-transparent border-0 p-0"
                >
                  অন্য প্রশ্ন ট্রাই করুন ({toBnDigits(mcqIndex + 1)}/{toBnDigits(MCQ_DEMOS.length)}) &rarr;
                </button>
                {selectedOption !== null && activeMcq.options[selectedOption]?.correct && (
                  <span className="inline-flex items-center gap-1 text-[11px] font-black px-2.5 py-1 rounded-full bg-emerald-700 text-white shadow-sm">
                    <CheckCircle2 className="w-3.5 h-3.5" /> সঠিক উত্তর!
                  </span>
                )}
                {selectedOption !== null && (
                  <button
                    type="button"
                    onClick={() => setSelectedOption(null)}
                    className="text-gray-500 hover:text-gray-700 cursor-pointer bg-transparent border-0 p-0"
                  >
                    রিসেট
                  </button>
                )}
              </div>
            </div>
          )}

          {activeDemo === 'ai' && (
            <div className="bg-white rounded-2xl border border-[#C5A880]/60 p-6 shadow-xs relative overflow-hidden">
              <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-stone-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#0B5A54] flex items-center justify-center text-[#FFF9EE]">
                    <MessageSquare className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-xs text-stone-900 block">প্রশ্নোত্তর সহায়ক</span>
                    <span className="text-[11px] text-stone-500">যেকোনো টপিক বা পার্থক্য নিয়ে প্রশ্ন লিখুন</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-3 pb-1">
                {[
                  'Candid vs Cynical পার্থক্য কী?',
                  'সংবিধানের ২৭ ও ২৯ অনুচ্ছেদের পার্থক্য কী?',
                  'কুষ্মাণ্ড ও অকালপক্ব বানান শুদ্ধ কেন?',
                  'লাভ-ক্ষতির দ্রুত সমাধান কৌশল কী?',
                ].map((p, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setCustomAiQuery(p);
                      handleAskLiveAi(p);
                    }}
                    className="px-2.5 py-1 rounded-xl text-[11px] font-bold shrink-0 bg-[#FAF8F3] hover:bg-[#FFF9EE] hover:text-[#0B5A54] border border-[#C5A880]/40 transition cursor-pointer text-[#1A2E2A]"
                  >
                    {p}
                  </button>
                ))}
              </div>

              <div className="flex gap-2 mb-3">
                <input
                  type="text"
                  placeholder="যেকোনো বিসিএস/ব্যাংক প্রশ্ন লিখুন (যেমন: সাবজাঙ্কটিভ নিয়ম...)"
                  value={customAiQuery}
                  onChange={(e) => setCustomAiQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleAskLiveAi();
                  }}
                  disabled={aiLoading}
                  className="flex-1 rounded-xl border border-stone-300 px-3 py-2 text-xs text-stone-900 focus:outline-none focus:border-[#0B5A54]"
                />
                <button
                  type="button"
                  onClick={() => handleAskLiveAi()}
                  disabled={aiLoading || !customAiQuery.trim()}
                  className="inline-flex items-center gap-1.5 bg-[#0B5A54] hover:bg-[#0F766E] disabled:opacity-50 text-white font-bold rounded-xl text-xs h-9 px-4 shrink-0 border-0 cursor-pointer"
                >
                  {aiLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  জিজ্ঞাসা করুন
                </button>
              </div>

              <div className="bg-[#FAF8F3] p-4 rounded-2xl border border-[#C5A880]/40 mb-3 min-h-[120px] max-h-[220px] overflow-y-auto no-scrollbar">
                {aiLoading ? (
                  <div className="flex items-center gap-2 text-xs text-[#0B5A54] font-semibold py-4 justify-center">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>উত্তর খোঁজা হচ্ছে...</span>
                  </div>
                ) : (
                  <div className="text-xs sm:text-sm text-[#1A2E2A] leading-relaxed font-normal whitespace-pre-wrap">
                    {aiResponse}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => handlePronounce(aiResponse.replace(/[#\*`_\[\]]/g, ' '))}
                  className="text-[#1A2E2A]/70 hover:text-[#0B5A54] flex items-center gap-1 font-semibold cursor-pointer bg-transparent border-0 p-0"
                >
                  <Volume2 className="w-3.5 h-3.5" />
                  <span>উত্তর শুনুন</span>
                </button>
                <button
                  type="button"
                  onClick={triggerAIMentor}
                  className="text-[#0B5A54] font-bold hover:underline cursor-pointer bg-transparent border-0 p-0"
                >
                  পূর্ণাঙ্গ চ্যাট উইন্ডো খুলুন &rarr;
                </button>
              </div>
            </div>
          )}

          {activeDemo === 'notebook' && (
            <div className="bg-white rounded-2xl border border-[#C5A880]/60 p-6 shadow-xs">
              <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-stone-100">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-[#0B5A54] text-white flex items-center justify-center">
                    <BookOpen className="w-4 h-4" />
                  </div>
                  <div>
                    <span className="font-bold text-xs text-stone-900 block">নোট ও রিভিশন খাতা</span>
                    <span className="text-[11px] text-stone-500">সংরক্ষিত শব্দ ও গুরুত্বপূর্ণ নিয়ম</span>
                  </div>
                </div>
                <Link href="/notebook" className="text-xs font-bold text-[#0B5A54] hover:underline no-underline">
                  নোটবুক খুলুন &rarr;
                </Link>
              </div>

              <div className="space-y-2 mb-4">
                <div className="p-3 rounded-xl bg-[#FAF8F3] border border-[#C5A880]/40 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-xs text-stone-900 block">Causative Verbs এর নিয়ম</span>
                    <span className="text-[11px] text-stone-600">Make/Have/Let + V1; কিন্তু Get + to + V1</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-stone-200 text-stone-700">ইংরেজি</span>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF8F3] border border-[#C5A880]/40 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-xs text-stone-900 block">সংবিধানের ২৭ ও ৩৯ নম্বর অনুচ্ছেদ</span>
                    <span className="text-[11px] text-stone-600">আইনের দৃষ্টিতে সমতা ও বাক-স্বাধীনতা</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-stone-200 text-stone-700">জিকে</span>
                </div>

                <div className="p-3 rounded-xl bg-[#FAF8F3] border border-[#C5A880]/40 flex items-center justify-between">
                  <div>
                    <span className="font-bold text-xs text-stone-900 block">অকাল কুষ্মাণ্ড (বাগধারা)</span>
                    <span className="text-[11px] text-stone-600">অপদার্থ ব্যক্তি | বিসিএস</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-white border border-stone-200 text-stone-700">বাংলা</span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-stone-500 font-medium flex items-center gap-1.5">
                  <Printer className="w-3.5 h-3.5 text-stone-500" /> পরীক্ষার আগে প্রিন্টযোগ্য শিট
                </span>
                <Link
                  href="/notebook"
                  className="inline-flex items-center bg-[#0B5A54] hover:bg-[#0F766E] text-white font-bold rounded-xl text-xs h-9 px-4 no-underline"
                >
                  আমার নোটবুক দেখুন
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
