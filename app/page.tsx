'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { motion, AnimatePresence } from 'framer-motion';
import CircularsStrip from '../components/CircularsStrip';
import FeedbackRequestForm from '../components/Feedback/FeedbackRequestForm';
import { Button, Tag, Input } from 'antd';
import {
  Sparkles,
  Brain,
  Compass,
  Flame,
  Zap,
  Target,
  ShieldCheck,
  BookmarkCheck,
  GraduationCap,
  TrendingUp,
  Bot,
  Volume2,
  Layers,
  Award,
  CheckCircle2,
  XCircle,
  ArrowRight,
  BookOpen,
  Play,
  RotateCcw,
  Clock,
  Printer,
  ChevronRight,
  Send,
  Users,
  ExternalLink,
  Globe,
} from 'lucide-react';
import {
  ThunderboltFilled,
  PlayCircleFilled,
  CheckCircleFilled,
  SoundOutlined,
  BookOutlined,
  RobotOutlined,
  FireOutlined,
  PlusOutlined,
  CheckOutlined,
  SyncOutlined,
  GithubOutlined,
  LinkedinOutlined,
} from '@ant-design/icons';
import axios from 'axios';
import Footer from '../components/Footer';
import DynamicExamTeaser from '../components/DynamicExamTeaser';
import { siteConfig } from '../lib/config/site';
import { toBnDigits } from '../lib/bn-digits';

// Sample Live Interactive Demos (labels distinct from the 6 tool cards below)
const DEMO_TABS = [
  { id: 'reel', label: 'মিনিট শব্দ কার্ড', icon: Play },
  { id: 'mcq', label: 'প্রশ্ন অনুশীলন ডেমো', icon: Target },
  { id: 'ai', label: 'Owl AI সহায়ক', icon: Bot },
  { id: 'notebook', label: 'রিভিশন বাইন্ডার', icon: BookOpen },
];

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

export default function LandingPage() {
  const [activeDemo, setActiveDemo] = useState<'reel' | 'mcq' | 'ai' | 'notebook'>('reel');

  // Interactive Reel state
  const [reelIndex, setReelIndex] = useState(0);
  const [savedToNotebook, setSavedToNotebook] = useState(false);
  const [isPronouncing, setIsPronouncing] = useState(false);

  // Interactive MCQ state
  const [mcqIndex, setMcqIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);

  // Live Interactive AI state
  const [customAiQuery, setCustomAiQuery] = useState('');
  const [aiResponse, setAiResponse] = useState<string>(
    'Candid মানে সরল বা অকপট (Frank, Outspoken)। আর Cynical মানে মানুষের ভালো উদ্দেশ্যে সন্দেহপ্রবণ বা স্বার্থপর মনে করা (Distrustful)।\n\n• মনে রাখার কৌশল: Can-did -> যা পারে অকপটে সরাসরি বলে।\n• বিসিএস ট্র্যাপ: ৪৩তম বিসিএস-এ "A person who doubts human sincerity" প্রশ্নের উত্তর ছিল Cynical।'
  );
  const [aiLoading, setAiLoading] = useState(false);

  // Daily target habit calculator
  const [selectedTargetExam, setSelectedTargetExam] = useState<'bcs' | 'bank' | 'primary'>('bcs');

  // Speech TTS handler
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

  // Live AI chat call
  const handleAskLiveAi = async (presetPrompt?: string) => {
    const query = presetPrompt || customAiQuery.trim();
    if (!query || aiLoading) return;

    setAiLoading(true);
    try {
      const res = await axios.post('/api/ai/chat', {
        messages: [{ role: 'user', content: query }],
      });

      if (res.data?.success && res.data?.reply) {
        setAiResponse(res.data.reply);
      }
    } catch {
      setAiResponse('দুঃখিত, সংযোগে সামান্য বিঘ্ন ঘটেছে। অনুগ্রহ করে আবার চেষ্টা করুন।');
    } finally {
      setAiLoading(false);
    }
  };

  const triggerAIMentor = () => {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(siteConfig.bot.eventTrigger, {
          detail: {
            prompt: 'বিসিএস ও ব্যাংক প্রিলিমিনারি প্রস্তুতির জন্য একটি রিভিশন পরিকল্পনা দিন।',
          },
        })
      );
      window.dispatchEvent(
        new CustomEvent(siteConfig.bot.legacyEventTrigger, {
          detail: {
            prompt: 'বিসিএস ও ব্যাংক প্রিলিমিনারি প্রস্তুতির জন্য একটি রিভিশন পরিকল্পনা দিন।',
          },
        })
      );
    }
  };

  const activeReel = REEL_DEMOS[reelIndex];
  const activeMcq = MCQ_DEMOS[mcqIndex];

  return (
    <div className="min-h-screen bg-[#FAF8F3] font-sans text-[#1A2E2A] selection:bg-[#0B5A54] selection:text-[#FFF9EE] relative">
      {/* 1. HERO BANNER */}
      <section className="relative overflow-hidden -mt-9 md:-mt-[100px] pt-14 md:pt-32 pb-16 md:pb-24 bg-[#FFF9EE] text-[#1A2E2A] border-b border-[#C5A880]/40">

        <div className="max-w-6xl mx-auto px-4 relative z-10">
          {/* Plain line above the headline */}
          <p className="flex items-center justify-center gap-3 text-xs sm:text-sm font-bold tracking-wide text-emerald-800 m-0 mb-6">
            <span className="h-px w-8 bg-emerald-800 shrink-0" aria-hidden />
            বিসিএস আর ব্যাংক চাকরির প্রস্তুতির জন্য
            <span className="h-px w-8 bg-emerald-800 shrink-0" aria-hidden />
          </p>

          {/* Main Headline */}
          <div className="text-center max-w-4xl mx-auto">
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight mb-6 leading-[1.15] text-stone-900">
              পড়ার পর ভুলে যাওয়ার ভয়?{' '}
              <span className="text-emerald-800">
                এবার প্রস্তুতি হবে টু-দ্য-পয়েন্ট ও স্ট্রেস-ফ্রি
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#1A2E2A]/80 font-normal max-w-2xl mx-auto mb-8 leading-relaxed">
              নীলক্ষেতের ভারী গাইডবই মুখস্থের বদলে দিনে মাত্র ৫ মিনিটে রিভিশন দিন পরীক্ষার উপযোগী গণিত সূত্র, সম্পাদকীয় ভোকাব ও মনে রাখার কৌশল।
            </p>

            {/* Primary Journey CTAs: আজকের ১০ -> কনসেপ্ট ল্যাব -> সার্কুলার */}
            <div className="flex flex-wrap items-center justify-center gap-3 mb-8">
              <Link
                href="/daily-10"
                className="min-h-[48px] px-6 py-3 rounded-xl bg-[#0B5A54] hover:bg-[#0F766E] text-[#FFF9EE] font-bold text-sm sm:text-base inline-flex items-center gap-2 no-underline transition-colors shadow-sm"
              >
                <PlayCircleFilled className="text-[#FFF9EE] text-lg" aria-hidden="true" />
                <span>আজকের ১০ শুরু করুন (ফ্রি)</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>

              <Link
                href="/prepare"
                className="min-h-[48px] px-6 py-3 rounded-xl bg-white hover:bg-[#FAF8F3] text-[#1A2E2A] font-bold text-sm sm:text-base border border-[#C5A880]/70 inline-flex items-center gap-2 no-underline transition-colors"
              >
                <GraduationCap className="w-4 h-4 text-[#0B5A54]" aria-hidden="true" />
                <span>সব পরীক্ষার প্রস্তুতি</span>
              </Link>
            </div>
          </div>

          {/* Interactive Dynamic Concept Lab Spotlight */}
          <DynamicExamTeaser />

          {/* Hero Trust Highlights (merged into hero) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-x-6 gap-y-3 max-w-5xl mx-auto border-t border-[#C5A880]/40 pt-6 text-sm font-semibold text-[#1A2E2A]/85">
            {[
              { icon: ShieldCheck, text: 'বিসিএস প্রিলি ও লিখিত প্যাটার্ন' },
              { icon: Award, text: 'বাংলাদেশ ব্যাংক ও সমন্বিত ৮ ব্যাংক' },
              { icon: BookmarkCheck, text: 'দ্রুত অপশন যাচাই ও সমাধান কৌশল' },
              { icon: Brain, text: 'বিগত বছরের প্রশ্ন ও ব্যাখ্যা' },
            ].map((item, idx) => {
              const IconComp = item.icon;
              return (
                <div
                  key={idx}
                  className="flex items-center justify-center gap-2.5 text-center"
                >
                  <IconComp className="w-4 h-4 text-[#0B5A54] shrink-0" />
                  <span>{item.text}</span>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live job circulars strip */}
      <CircularsStrip />

      {/* 3. LIVE INTERACTIVE SIMULATOR */}
      <section className="relative py-12 md:py-16 bg-[#FAF8F3] border-b border-[#C5A880]/40">
        <div className="relative max-w-5xl mx-auto px-4">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center max-w-2xl mx-auto mb-8"
          >
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black px-3 py-1.5 rounded-full bg-[#0B5A54] text-[#FFF9EE] shadow-sm mb-4">
              লাইভ ডেমো — লগইন লাগবে না
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-[#1A2E2A] mb-2 tracking-tight">
              এখনই সাইটটির{' '}
              <span className="text-[#0B5A54]">
                মূল ফিচারগুলো
              </span>{' '}
              চালিয়ে দেখুন
            </h2>
            <p className="text-xs sm:text-sm text-[#1A2E2A]/75 font-medium">
              লগইন করার আগেই অভিজ্ঞতা নিন কীভাবে {siteConfig.nameBn} আপনার প্রতিদিনের প্রস্তুতি সহজ করে।
            </p>
          </motion.div>

          {/* Interactive Navigation Pills */}
          <div className="flex items-center justify-center mb-8">
            <div className="flex items-center gap-1.5 p-1.5 rounded-full bg-white border border-slate-200 shadow-sm overflow-x-auto no-scrollbar max-w-full">
              {DEMO_TABS.map((tab) => {
                const IconComp = tab.icon;
                const isActive = activeDemo === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => setActiveDemo(tab.id as any)}
                    className={`px-4 py-2.5 rounded-full text-xs sm:text-sm font-bold transition-all flex items-center gap-2 shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-emerald-700 text-white shadow-md shadow-emerald-600/25 scale-105'
                        : 'text-gray-600 hover:text-emerald-700 hover:bg-white'
                    }`}
                  >
                    <IconComp className="w-4 h-4" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dynamic Interactive Card Container */}
          <div className="max-w-xl mx-auto">
            <AnimatePresence mode="wait">
              {/* TAB 1: REEL CARD DEMO */}
              {activeDemo === 'reel' && (
                <motion.div
                  key={`reel-demo-${reelIndex}`}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.3 }}
                  whileHover={{ y: -4 }}
                  className="bg-white rounded-3xl border border-emerald-100 p-6 shadow-2xl shadow-emerald-900/10 ring-1 ring-emerald-50 relative overflow-hidden"
                >
                  <div className="flex items-center justify-between mb-4 pb-3 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-emerald-700 text-white flex items-center justify-center font-bold text-xs">
                        <Zap className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-black text-xs text-gray-900 block">{siteConfig.bot.name} রিলস ক্যাপসুল</span>
                        <span className="text-[10px] text-gray-600">ক্যাপসুল {toBnDigits(reelIndex + 1)} / {toBnDigits(REEL_DEMOS.length)}</span>
                      </div>
                    </div>
                    <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-cyan-700 text-white shadow-sm">
                      ভোকাবুলারি
                    </span>
                  </div>

                  {/* Word Content */}
                  <div className="bg-emerald-50 p-5 rounded-2xl border border-emerald-100 mb-4">
                    <div className="flex items-center justify-between mb-2">
                      <div>
                        <span className="text-4xl font-black block tracking-tight text-slate-900">{activeReel.word}</span>
                        <span className="inline-block mt-1.5 text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-700 text-white uppercase tracking-widest shadow-sm">
                          {activeReel.pos}
                        </span>
                      </div>
                      <Button
                        shape="circle"
                        icon={<Volume2 className="w-4 h-4 text-white" />}
                        loading={isPronouncing}
                        onClick={() => handlePronounce(activeReel.word)}
                        className="bg-emerald-700 hover:!bg-emerald-600 !text-white border-0 shadow-xs flex items-center justify-center"
                        title="উচ্চারণ শুনুন"
                      />
                    </div>

                    <div className="space-y-2 text-xs sm:text-sm text-gray-700 pt-2 border-t border-emerald-100">
                      <div className="flex items-baseline gap-2">
                        <span className="font-bold text-gray-500 text-xs">বাংলা অর্থ:</span>
                        <span className="font-black text-emerald-950 text-base">{activeReel.bangla}</span>
                      </div>

                      <div className="text-xs text-gray-600 font-medium">
                        <span className="font-bold text-gray-500 block text-[11px]">ইংরেজি অর্থ:</span>
                        {activeReel.meaning}
                      </div>

                      <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl flex items-start gap-2 text-xs">
                        <Sparkles className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-amber-950 block text-[11px]">মনে রাখার কৌশল:</span>
                          <span className="text-amber-900 leading-snug">{activeReel.mnemonic}</span>
                        </div>
                      </div>

                      <div className="flex items-center flex-wrap gap-1.5 pt-2">
                        <span className="text-[10px] font-bold text-gray-600">বিগত পরীক্ষা:</span>
                        {activeReel.exams.map((ex, idx) => (
                          <span key={idx} className="text-[10px] font-black px-2 py-0.5 rounded-full bg-violet-600 text-white shadow-sm">
                            {ex}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center justify-between pt-2">
                    <Button
                      icon={savedToNotebook ? <CheckOutlined /> : <PlusOutlined />}
                      onClick={() => setSavedToNotebook(!savedToNotebook)}
                      className={`font-bold text-xs rounded-xl h-9 px-4 ${
                        savedToNotebook
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-400'
                          : 'bg-emerald-700 hover:!bg-emerald-600 !text-white border-0 shadow-md shadow-emerald-600/25'
                      }`}
                    >
                      {savedToNotebook ? 'নোটবুকে সেভ হয়েছে!' : 'নোটবুকে সেভ করুন'}
                    </Button>

                    <Button
                      onClick={() => {
                        setReelIndex((prev) => (prev + 1) % REEL_DEMOS.length);
                        setSavedToNotebook(false);
                      }}
                      className="text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 border-0 rounded-xl h-9"
                    >
                      পরবর্তী ক্যাপসুল &rarr;
                    </Button>
                  </div>

                  {/* Capsule progress dots */}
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
                            idx === reelIndex
                              ? 'w-7 bg-emerald-600 shadow-sm'
                              : 'w-2 bg-slate-300 hover:bg-emerald-500'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </motion.div>
              )}

              {/* TAB 2: LIVE MCQ DEMO */}
              {activeDemo === 'mcq' && (
                <motion.div
                  key={`mcq-demo-${mcqIndex}`}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.3 }}
                  whileHover={{ y: -4 }}
                  className="bg-white rounded-3xl border border-[#C5A880]/50 p-6 shadow-md relative overflow-hidden"
                >
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-stone-100">
                    <span className="bg-[#0B5A54] text-[#FFF9EE] text-[10px] font-black px-2.5 py-1 rounded-lg shadow-sm">
                      {activeMcq.exam}
                    </span>
                    <span className="text-xs text-gray-600 font-bold">{activeMcq.topic}</span>
                  </div>

                  <h3 className="font-bold text-sm sm:text-base text-slate-900 mb-4 leading-snug">
                    &quot;{activeMcq.question}&quot;
                  </h3>

                  {/* Options */}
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

                  {/* Explanation box on click */}
                  {selectedOption !== null && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-3 bg-emerald-50/80 border border-emerald-200 rounded-xl text-xs text-emerald-950 leading-relaxed font-medium mb-3"
                    >
                      <span className="font-bold text-emerald-900 block mb-0.5">সঠিক উত্তরের ব্যাখ্যা:</span>
                      {activeMcq.explanation}
                    </motion.div>
                  )}

                  <div className="flex justify-between items-center text-xs text-gray-600 pt-1">
                    <button
                      onClick={() => {
                        setMcqIndex((prev) => (prev + 1) % MCQ_DEMOS.length);
                        setSelectedOption(null);
                      }}
                      className="text-emerald-700 font-bold hover:underline cursor-pointer"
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
                        onClick={() => setSelectedOption(null)}
                        className="text-gray-500 hover:text-gray-700 cursor-pointer"
                      >
                        রিসেট
                      </button>
                    )}
                  </div>
                </motion.div>
              )}

              {/* TAB 3: LIVE FUNCTIONAL AI MENTOR DEMO */}
              {activeDemo === 'ai' && (
                <motion.div
                  key="ai-demo"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.3 }}
                  whileHover={{ y: -4 }}
                  className="bg-white rounded-3xl border border-[#C5A880]/50 p-6 shadow-md relative overflow-hidden"
                >
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-stone-100">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-[#0B5A54] flex items-center justify-center text-[#FFF9EE]">
                        <Bot className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-black text-xs text-[#1A2E2A] block">{siteConfig.bot.name}-কে জিজ্ঞেস করুন</span>
                        <span className="text-[10px] text-[#0B5A54] font-medium">নিচে প্রশ্ন লিখুন, সরাসরি উত্তর পাবেন</span>
                      </div>
                    </div>
                    <span className="text-[10px] font-black px-2.5 py-1 rounded-full bg-[#0B5A54] text-[#FFF9EE] shadow-sm">
                      লাইভ এআই
                    </span>
                  </div>

                  {/* Preset Quick Chips */}
                  <div className="flex gap-1.5 overflow-x-auto no-scrollbar mb-3 pb-1">
                    {[
                      'Candid vs Cynical পার্থক্য কী?',
                      'সংবিধানের ২৭ ও ২৯ অনুচ্ছেদের পার্থক্য কী?',
                      'কুষ্মাণ্ড ও অকালপক্ব বানান শুদ্ধ কেন?',
                      'লাভ-ক্ষতির দ্রুত সমাধান কৌশল কী?',
                    ].map((p, idx) => (
                      <button
                        key={idx}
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

                  {/* Real-time Custom Query Input */}
                  <div className="flex gap-2 mb-3">
                    <Input
                      placeholder="যেকোনো বিসিএস/ব্যাংক প্রশ্ন লিখুন (যেমন: সাবজাঙ্কটিভ নিয়ম...)"
                      value={customAiQuery}
                      onChange={(e) => setCustomAiQuery(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAskLiveAi();
                      }}
                      disabled={aiLoading}
                      className="rounded-xl text-xs py-2"
                    />
                    <Button
                      type="primary"
                      loading={aiLoading}
                      onClick={() => handleAskLiveAi()}
                      disabled={!customAiQuery.trim()}
                      icon={<Send className="w-3.5 h-3.5" />}
                      className="bg-[#0B5A54] hover:!bg-[#0F766E] font-bold rounded-xl text-xs h-9 px-4 shrink-0 border-0"
                    >
                      জিজ্ঞাসা করুন
                    </Button>
                  </div>

                  {/* AI Response Display */}
                  <div className="bg-[#FAF8F3] p-4 rounded-2xl border border-[#C5A880]/40 mb-3 min-h-[120px] max-h-[220px] overflow-y-auto no-scrollbar">
                    {aiLoading ? (
                      <div className="flex items-center gap-2 text-xs text-[#0B5A54] font-semibold py-4 justify-center">
                        <SyncOutlined spin />
                        <span>{siteConfig.bot.name} নির্ভুল উত্তর তৈরি করছে...</span>
                      </div>
                    ) : (
                      <div className="text-xs sm:text-sm text-[#1A2E2A] leading-relaxed font-normal whitespace-pre-wrap">
                        {aiResponse}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs">
                    <button
                      onClick={() => handlePronounce(aiResponse.replace(/[#\*`_\[\]]/g, ' '))}
                      className="text-[#1A2E2A]/70 hover:text-[#0B5A54] flex items-center gap-1 font-semibold cursor-pointer"
                    >
                      <Volume2 className="w-3.5 h-3.5" />
                      <span>উত্তর শুনুন</span>
                    </button>
                    <button
                      onClick={triggerAIMentor}
                      className="text-[#0B5A54] font-bold hover:underline cursor-pointer"
                    >
                      পূর্ণাঙ্গ চ্যাট উইন্ডো খুলুন &rarr;
                    </button>
                  </div>
                </motion.div>
              )}

              {/* TAB 4: NOTEBOOK BINDER DEMO */}
              {activeDemo === 'notebook' && (
                <motion.div
                  key="notebook-demo"
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.96 }}
                  transition={{ duration: 0.3 }}
                  className="bg-white rounded-3xl border border-gray-200 p-6 shadow-xl"
                >
                  <div className="flex items-center justify-between mb-3 pb-2 border-b border-gray-100">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-xl bg-teal-600 text-white flex items-center justify-center">
                        <BookOpen className="w-4 h-4" />
                      </div>
                      <div>
                        <span className="font-black text-xs text-gray-900 block">ব্যক্তিগত স্টাডি বাইন্ডার</span>
                        <span className="text-[10px] text-gray-400">সংরক্ষিত শব্দ ও ব্যাকরণ ট্র্যাপ</span>
                      </div>
                    </div>
                    <Tag color="green" className="text-[10px] font-bold rounded-md m-0 border-0">
                      রিভিশন রেডি
                    </Tag>
                  </div>

                  <div className="space-y-2 mb-4">
                    <div className="p-3 rounded-xl bg-teal-50 border border-teal-200 flex items-center justify-between transition-all hover:shadow-md hover:-translate-y-0.5">
                      <div>
                        <span className="font-black text-xs text-teal-950 block">Causative Verbs এর নিয়ম</span>
                        <span className="text-[11px] text-teal-700">Make/Have/Let + V1; কিন্তু Get + to + V1</span>
                      </div>
                      <Tag color="cyan" style={{ color: '#0e7490', backgroundColor: '#ecfeff', borderColor: '#a5f3fc' }} className="text-[9px] font-bold m-0">ইংরেজি</Tag>
                    </div>

                    <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between transition-all hover:shadow-md hover:-translate-y-0.5">
                      <div>
                        <span className="font-black text-xs text-amber-950 block">সংবিধানের ২৭ ও ৩৯ নম্বর অনুচ্ছেদ</span>
                        <span className="text-[11px] text-amber-800">আইনের দৃষ্টিতে সমতা ও বাক-স্বাধীনতা</span>
                      </div>
                      <Tag color="gold" className="text-[9px] font-bold m-0">জিকে</Tag>
                    </div>

                    <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-between transition-all hover:shadow-md hover:-translate-y-0.5">
                      <div>
                        <span className="font-black text-xs text-rose-950 block">অকাল কুষ্মাণ্ড (বাগধারা)</span>
                        <span className="text-[11px] text-rose-800">অপদার্থ ব্যক্তি | বিসিএস</span>
                      </div>
                      <Tag color="volcano" className="text-[9px] font-bold m-0">বাংলা</Tag>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-1">
                    <span className="text-xs text-gray-500 font-medium flex items-center gap-1">
                      <Printer className="w-3.5 h-3.5 text-gray-500" /> পরীক্ষার আগে ১-ক্লিক প্রিন্ট শিট
                    </span>
                    <Link href="/notebook">
                      <Button className="bg-teal-700 hover:!bg-teal-600 !text-white font-bold rounded-xl text-xs h-9 px-4 border-0">
                        আমার নোটবুক খুলুন
                      </Button>
                    </Link>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </section>

      {/* 5. INTERACTIVE 5-MINUTE DAILY HABIT (Flat Cream/Teal/Gold) */}
      <section className="py-12 md:py-16 bg-[#FFF9EE] text-[#1A2E2A] relative overflow-hidden border-b border-[#C5A880]/40">
        <div className="max-w-5xl mx-auto px-4 relative z-10">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            className="text-center max-w-2xl mx-auto mb-8"
          >
            <h2 className="text-2xl sm:text-4xl font-black text-[#1A2E2A] mb-2 tracking-tight">
              সকাল, দুপুর, রাত — তিন ধাপে ছোট রিভিশন
            </h2>
            <p className="text-xs sm:text-sm text-[#1A2E2A]/75 font-normal">
              পরীক্ষা বেছে নিলে নিচের তিন ধাপের কাজ বদলে যাবে।
            </p>
          </motion.div>

          {/* Interactive Exam Selector Tabs */}
          <div className="flex flex-wrap items-center justify-center gap-2 mb-8">
            {[
              { id: 'bcs', label: 'বিসিএস প্রিলিমিনারি' },
              { id: 'bank', label: 'বাংলাদেশ ব্যাংক ও ৮ ব্যাংক' },
              { id: 'primary', label: 'প্রাইমারি শিক্ষক ও NTRCA' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setSelectedTargetExam(tab.id as any)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer ${
                  selectedTargetExam === tab.id
                    ? 'bg-[#0B5A54] text-[#FFF9EE] font-black shadow-sm'
                    : 'bg-white text-[#1A2E2A] border border-[#C5A880]/60 hover:border-[#0B5A54] hover:text-[#0B5A54]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Step 1 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.1 }}
              className="bg-white border border-[#C5A880]/50 p-6 rounded-2xl shadow-xs relative"
            >
              <div className="w-10 h-10 rounded-xl bg-[#FAF8F3] text-[#0B5A54] flex items-center justify-center font-bold mb-4 border border-[#C5A880]/60">
                <Clock className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-black uppercase tracking-wider text-[#0B5A54] block mb-1">
                সকাল ৮:০০ • ঘুম থেকে উঠে
              </span>
              <h3 className="font-black text-base text-[#1A2E2A] mb-2">
                {selectedTargetExam === 'bcs'
                  ? '৩টি বিসিএস ভোকাব ও সম্পাদকীয় শব্দ (২ মিনিট)'
                  : selectedTargetExam === 'bank'
                  ? '৪টি হাই-ফ্রিকোয়েন্সি ব্যাংক ভোকাব (২ মিনিট)'
                  : '৩টি বাংলা প্রমিত বানান ও বাগধারা (২ মিনিট)'}
              </h3>
              <p className="text-xs text-[#1A2E2A]/75 leading-relaxed font-normal m-0">
                নাস্তার টেবিলে বা বাসে বসে ৩টি সম্পাদকীয় ভোকাব ও ব্যাকরণ ট্র্যাপ পড়ে নিন। কোনো ভারী বই খোলার প্রয়োজন নেই।
              </p>
            </motion.div>

            {/* Step 2 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.2 }}
              className="bg-white border border-[#C5A880]/50 p-6 rounded-2xl shadow-xs relative"
            >
              <div className="w-10 h-10 rounded-xl bg-[#FAF8F3] text-[#0B5A54] flex items-center justify-center font-bold mb-4 border border-[#C5A880]/60">
                <Target className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-black uppercase tracking-wider text-[#0B5A54] block mb-1">
                দুপুর ২:০০ • লাঞ্চ ব্রেকে
              </span>
              <h3 className="font-black text-base text-[#1A2E2A] mb-2">
                {selectedTargetExam === 'bcs'
                  ? '৩টি বিসিএস ব্যাকরণ ও জিকে MCQ (২ মিনিট)'
                  : selectedTargetExam === 'bank'
                  ? '৩টি গণিত কৌশল ও ক্রিটিক্যাল রিজনিং (২ মিনিট)'
                  : '৩টি প্রাইমারি বিগত প্রশ্ন ও প্যাডাগজি (২ মিনিট)'}
              </h3>
              <p className="text-xs text-[#1A2E2A]/75 leading-relaxed font-normal m-0">
                সহপাঠীদের সাথে অনুশীলনে অংশ নিন, তৎক্ষণাৎ সঠিক উত্তর দেখুন এবং ব্যাখ্যা পড়ে নিয়মটি আয়ত্ত করুন।
              </p>
            </motion.div>

            {/* Step 3 */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: 0.3 }}
              className="bg-white border border-[#C5A880]/50 p-6 rounded-2xl shadow-xs relative"
            >
              <div className="w-10 h-10 rounded-xl bg-[#FAF8F3] text-[#0B5A54] flex items-center justify-center font-bold mb-4 border border-[#C5A880]/60">
                <RotateCcw className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-black uppercase tracking-wider text-[#0B5A54] block mb-1">
                রাত ১০:০০ • ঘুমানোর আগে
              </span>
              <h3 className="font-black text-base text-[#1A2E2A] mb-2">ভুলের খাতা ও রিভিশন (১ মিনিট)</h3>
              <p className="text-xs text-[#1A2E2A]/75 leading-relaxed font-normal m-0">
                আজকের দিনের যে প্রশ্নে খটকা লেগেছিল তা ১ নজরে দেখে নিশ্চিন্তে ঘুমান। আপনার ব্রেন রাতে তা স্মৃতিতে সাজিয়ে নেবে।
              </p>
            </motion.div>
          </div>
        </div>
      </section>

      {/* 6. UNIFIED TOOLS (Max 6 items, single 3x2 grid, same light family) */}
      <section className="py-12 md:py-16 max-w-6xl mx-auto px-4">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center max-w-2xl mx-auto mb-8"
        >
          <h2 className="text-2xl sm:text-4xl font-black text-[#1A2E2A] mb-2 tracking-tight">
            প্রস্তুতির প্রতিটি ধাপের টুলস
          </h2>
          <p className="text-sm text-[#1A2E2A]/75 m-0">
            মূল অনুশীলন সবার জন্য ফ্রি — প্রগ্রেস, স্ট্রিক ও নোটবুক সেভ করতে ফ্রি অ্যাকাউন্ট প্রয়োজন।
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              href: '/feed',
              icon: Play,
              title: 'প্রস্তুতি ক্যাপসুল ফিড',
              desc: 'একটানা স্ক্রলের বদলে ছোট ছোট কার্ডে সম্পাদকীয় শব্দ, ব্যাকরণ নিয়ম ও প্রতিদিনের কুইজ।',
              cta: 'ফিড এক্সপ্লোর করুন',
            },
            {
              href: '/daily-capsule',
              icon: Zap,
              title: 'ডেইলি ক্যাপসুল',
              desc: 'প্রতিদিন ৫টি নির্বাচিত শব্দ ও ৫টি কুইজ — গেস্ট হিসেবেই সরাসরি অনুশীলন শুরু করা যায়।',
              cta: 'ক্যাপসুল খুলুন',
            },
            {
              href: '/bangla/baghdhara',
              icon: BookmarkCheck,
              title: 'প্রমিত বাগধারা ও শব্দতত্ত্ব',
              desc: 'ণ-ত্ব/ষ-ত্ব বিধান অনুযায়ী প্রমিত বানান শুদ্ধিকরণ এবং বিগত বিসিএস/ব্যাংক পরীক্ষার প্রশ্ন।',
              cta: 'বাগধারা ডিরেক্টরি',
            },
            {
              href: '/focus-writing',
              icon: BookOpen,
              title: 'ফোকাস রাইটিং ও ডাটা ভল্ট',
              desc: 'ব্যাংক ও বিসিএস লিখিত পরীক্ষার জন্য ৩৮টি গুরুত্বপূর্ণ টপিক ও যাচাইকৃত তথ্য-উপাত্ত।',
              cta: 'রাইটিং ভল্ট দেখুন',
            },
            {
              href: '/flashcards',
              icon: RotateCcw,
              title: 'ভুলের খাতা ও SM-2 কার্ড',
              desc: 'কুইজে ভুল হওয়া প্রশ্ন নির্দিষ্ট সময় পর পর রিভিশনে এসে তথ্য স্মৃতিতে স্থায়ী করতে সাহায্য করে।',
              cta: 'রিভিশন কার্ড প্র্যাকটিস',
            },
            {
              href: '/pomodoro',
              icon: Clock,
              title: 'পোমোডোরো ফোকাস টাইমার',
              desc: 'কাস্টমাইজেবল ব্যাকগ্রাউন্ড, অটো ফুলস্ক্রিন ও পড়ার ঘণ্টা-মিনিটের নির্ভরযোগ্য অ্যানালিটিক্স।',
              cta: 'ফোকাস টাইমার খুলুন',
            },
          ].map((tool) => {
            const IconComp = tool.icon;
            return (
              <Link
                key={tool.href}
                href={tool.href}
                className="bg-white p-6 rounded-2xl border border-[#C5A880]/50 hover:border-[#0B5A54] shadow-2xs flex flex-col justify-between no-underline transition-colors"
              >
                <div>
                  <div className="w-11 h-11 rounded-xl bg-[#0B5A54] text-[#FFF9EE] flex items-center justify-center mb-4">
                    <IconComp className="w-5 h-5" />
                  </div>
                  <h3 className="font-black text-lg text-[#1A2E2A] mb-2">{tool.title}</h3>
                  <p className="text-xs text-[#1A2E2A]/75 leading-relaxed font-normal m-0">
                    {tool.desc}
                  </p>
                </div>
                <span className="mt-5 text-xs font-black text-[#0B5A54] flex items-center gap-1">
                  {tool.cta} <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 7. COVERED COMPETITIVE EXAMS */}
      <section className="bg-[#FFF9EE] border-y border-[#C5A880]/40 py-10">
        <div className="max-w-5xl mx-auto px-4 text-center">
          <span className="text-xs font-bold text-[#0B5A54] block mb-2">
            লক্ষ্য পরীক্ষা
          </span>
          <h3 className="text-xl sm:text-2xl font-black text-[#1A2E2A] mb-6">
            যেসব নিয়োগ পরীক্ষার জন্য {siteConfig.nameBn} ডিজাইন করা হয়েছে
          </h3>
          <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
            {[
              'বিসিএস প্রিলিমিনারি ও লিখিত',
              'বাংলাদেশ ব্যাংক সহকারী পরিচালক (AD)',
              'সমন্বিত ৮ ব্যাংক অফিসার / সিনিয়র অফিসার',
              'প্রাথমিক বিদ্যালয় সহকারী শিক্ষক নিয়োগ (DPE)',
              'এনটিআরসিএ (NTRCA) শিক্ষক নিবন্ধন',
              'পিএসসি নন-ক্যাডার ও মন্ত্রণালয় পদ',
            ].map((exam, idx) => (
              <span
                key={idx}
                className="bg-white border border-[#C5A880]/50 px-4 py-2.5 rounded-2xl text-xs sm:text-sm font-bold text-[#1A2E2A] shadow-2xs flex items-center gap-2"
              >
                <ShieldCheck className="w-4 h-4 text-[#0B5A54]" />
                <span>{exam}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 7.5 FEEDBACK REQUEST */}
      <section className="border-b border-[#C5A880]/40 bg-[#FAF8F3] py-12 md:py-16">
        <div className="mx-auto grid max-w-6xl items-start gap-8 px-4 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="relative">
            <div className="flex items-center gap-2.5">
              <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[#0B5A54] text-[#FFF9EE] shadow-sm">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </span>
              <span className="text-xs font-black uppercase tracking-wider text-[#0B5A54]">আপনার মতামত</span>
            </div>
            <h2 className="mt-3 text-2xl font-black leading-tight text-[#1A2E2A] sm:text-3xl">
              কী দরকার, কী আটকে রাখছে?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#1A2E2A]/75">
              নতুন ফিচার, রিসোর্স, বাগ বা যেকোনো পরামর্শ লিখে পাঠান। প্রতিটি অনুরোধ অ্যাডমিন
              প্যানেলে যায়, আর আপনি <Link href="/feedback" className="font-bold text-[#0B5A54] underline">/feedback</Link>-এ
              স্ট্যাটাস ও উত্তর দেখতে পাবেন।
            </p>
            <ul className="mt-5 list-none space-y-2.5 p-0 text-sm text-[#1A2E2A]/80">
              {[
                'প্রতিটি অনুরোধ পড়া হয় — কোনোটা হারিয়ে যায় না',
                'স্ট্যাটাস: নতুন → পর্যালোচনায় → পরিকল্পিত → কাজ চলছে → সম্পন্ন',
                'সম্পন্ন হলে ইন-অ্যাপ নোটিফিকেশন ও ইমেইল পাবেন',
              ].map((line) => (
                <li key={line} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#0B5A54]" aria-hidden="true" />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
            <p className="mt-5 rounded-2xl border border-[#C5A880]/50 bg-[#FFF9EE] px-4 py-3 text-[11px] leading-relaxed text-[#1A2E2A]/70">
              গেস্ট হিসেবে লিখে রাখতে পারেন — পাঠানোর সময় শুধু লগইন লাগবে, লেখা হারাবে না।
            </p>
          </div>
          <FeedbackRequestForm />
        </div>
      </section>

      {/* 8. CALL TO ACTION FINALE */}
      <section className="py-10 md:py-14 max-w-5xl mx-auto px-4">
        <div className="bg-[#FFF9EE] border border-[#C5A880]/70 text-[#1A2E2A] rounded-3xl p-8 sm:p-12 shadow-sm relative overflow-hidden text-center">
          <div className="relative z-10 max-w-2xl mx-auto">
            <h2 className="text-2xl sm:text-4xl font-black text-[#1A2E2A] mb-4 tracking-tight leading-tight">
              আজকের ১০ দিয়ে শুরু করুন
            </h2>
            <p className="text-xs sm:text-base text-[#1A2E2A]/80 font-normal mb-8 leading-relaxed">
              প্রতিদিন ১০টি যাচাই করা প্রশ্ন — ৫ মিনিট লাগে, গেস্ট হিসেবেই ফ্রি অনুশীলন করা যায়। ফ্রি অ্যাকাউন্টে লগইন করলে আপনার স্কোর ও স্ট্রিক সংরক্ষিত থাকে।
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/daily-10"
                className="min-h-[48px] px-8 py-3 rounded-2xl bg-[#0B5A54] hover:bg-[#0F766E] text-[#FFF9EE] font-black text-sm sm:text-base inline-flex items-center gap-2 no-underline transition-colors shadow-sm"
              >
                <PlayCircleFilled className="text-[#FFF9EE]" aria-hidden="true" />
                <span>আজকের ১০ শুরু করুন</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/prepare"
                className="min-h-[48px] px-6 py-3 rounded-2xl bg-white hover:bg-[#FAF8F3] text-[#1A2E2A] font-bold text-sm sm:text-base border border-[#C5A880]/70 inline-flex items-center gap-2 no-underline transition-colors"
              >
                <span>সব পরীক্ষার প্রস্তুতি দেখুন</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 10. DETAILED COMPREHENSIVE FOOTER */}
      <Footer />
    </div>
  );
}
