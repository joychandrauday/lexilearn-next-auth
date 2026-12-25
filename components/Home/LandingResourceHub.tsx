'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookA,
  BookMarked,
  BookOpen,
  Briefcase,
  Calculator,
  CalendarCheck,
  CalendarClock,
  Clock,
  Compass,
  Database,
  FileEdit,
  Flag,
  Flame,
  GraduationCap,
  Landmark,
  Layers,
  Lightbulb,
  NotebookPen,
  PenTool,
  Pill,
  Radar,
  RotateCcw,
  ScrollText,
  Swords,
  Target,
  Timer,
  Zap,
} from 'lucide-react';
import { CanonicalExamId, DEFAULT_CANONICAL_EXAM, getCanonicalExam } from '../../lib/config/exams';
import { recordLastActivity } from '../../lib/utils/activity-tracker';

type HubCategory = 'all' | 'exams' | 'practice' | 'language' | 'retention';

interface ResourceItem {
  key: string;
  title: string;
  desc: string;
  href: string;
  category: Exclude<HubCategory, 'all'>;
  accessLabel: 'ফ্রি' | 'সেভসহ ফ্রি';
  icon: React.ComponentType<{ className?: string }>;
  examTags?: CanonicalExamId[];
  featured?: boolean;
}

const RESOURCE_ITEMS: ResourceItem[] = [
  // 1. পরীক্ষা ও রুটিন
  {
    key: 'bcs',
    title: 'বিসিএস প্রিলি ও লিখিত গাইড',
    desc: '২০০ নম্বরের মানবণ্টন, বিষয়ভিত্তিক শর্ট নোট ও ক্যাডার প্রস্তুতির গাইডলাইন।',
    href: '/prepare/bcs',
    category: 'exams',
    accessLabel: 'ফ্রি',
    icon: Award,
    examTags: ['bcs'],
    featured: true,
  },
  {
    key: 'bank-ad-60',
    title: 'BB AD ৬০ দিনের মিশন',
    desc: 'বাংলাদেশ ব্যাংক সহকারী পরিচালক পদের ৬০ দিনের দৈনিক রুটিন ও ট্র্যাকার।',
    href: '/bank-ad-60',
    category: 'exams',
    accessLabel: 'সেভসহ ফ্রি',
    icon: Target,
    examTags: ['bb-ad'],
    featured: true,
  },
  {
    key: 'combined-bank',
    title: 'সমন্বিত ব্যাংক প্রস্তুতি',
    desc: 'সিনিয়র অফিসার ও অফিসার পরীক্ষার ম্যাথ, ইংলিশ ও ফোকাস রাইটিং ট্র্যাক।',
    href: '/prepare/combined-bank',
    category: 'exams',
    accessLabel: 'ফ্রি',
    icon: Landmark,
    examTags: ['combined-bank', 'bb-ad'],
  },
  {
    key: 'primary',
    title: 'প্রাইমারি শিক্ষক নিয়োগ',
    desc: '৮০ নম্বরের প্রাইমারি পরীক্ষার বাংলা, ইংরেজি, গণিত ও সাধারণ জ্ঞান।',
    href: '/prepare/primary',
    category: 'exams',
    accessLabel: 'ফ্রি',
    icon: BookMarked,
    examTags: ['primary'],
  },
  {
    key: 'ntrca',
    title: 'এনটিআরসিএ শিক্ষক নিবন্ধন',
    desc: 'স্কুল ও কলেজ পর্যায়ের প্রিলিমিনারি সিলেবাস ও বিগত প্রশ্ন বিশ্লেষণ।',
    href: '/prepare/ntrca',
    category: 'exams',
    accessLabel: 'ফ্রি',
    icon: GraduationCap,
    examTags: ['ntrca'],
  },
  {
    key: 'govt',
    title: 'মন্ত্রণালয় ও সরকারি চাকরি',
    desc: 'নন-ক্যাডার, অডিটর ও মন্ত্রণালয়ের নিয়োগ পরীক্ষার সমন্বিত প্রস্তুতি।',
    href: '/prepare/govt',
    category: 'exams',
    accessLabel: 'ফ্রি',
    icon: Briefcase,
    examTags: ['govt'],
  },

  // 2. অনুশীলন ও মক
  {
    key: 'daily-10',
    title: 'আজকের ১০ (Daily 10)',
    desc: 'প্রতিদিন ১০টি যাচাই করা প্রশ্ন — ৫ মিনিটে রিয়েল-টাইম স্কোর ও ব্যাখ্যা।',
    href: '/daily-10',
    category: 'practice',
    accessLabel: 'ফ্রি',
    icon: Zap,
    examTags: ['bcs', 'bb-ad', 'combined-bank', 'primary', 'ntrca', 'govt'],
    featured: true,
  },
  {
    key: 'question-bank',
    title: 'প্রশ্নব্যাংক',
    desc: 'বিষয় ও টপিকভিত্তিক হাজারো প্রশ্ন বিস্তারিত ব্যাখ্যা ও সূত্রসহ।',
    href: '/question-bank',
    category: 'practice',
    accessLabel: 'ফ্রি',
    icon: Database,
    examTags: ['bcs', 'bb-ad', 'combined-bank', 'primary', 'ntrca', 'govt'],
    featured: true,
  },
  {
    key: 'papers',
    title: 'বিগত বছরের প্রশ্নপত্র',
    desc: 'সাল ও পরীক্ষাভিত্তিক আসল প্রশ্নপত্র ধরে সরাসরি অনুশীলন করুন।',
    href: '/papers',
    category: 'practice',
    accessLabel: 'ফ্রি',
    icon: ScrollText,
    examTags: ['bcs', 'bb-ad', 'combined-bank', 'primary', 'ntrca'],
  },
  {
    key: 'mock-test',
    title: '৫০ প্রশ্নের পূর্ণাঙ্গ মক',
    desc: 'সময়সীমা ও নেগেটিভ মার্কিংসহ আসল পরীক্ষার পরিবেশে নিজেকে যাচাই।',
    href: '/mock-test',
    category: 'practice',
    accessLabel: 'সেভসহ ফ্রি',
    icon: Timer,
    examTags: ['bcs', 'bb-ad', 'combined-bank', 'primary'],
    featured: true,
  },
  {
    key: 'math',
    title: 'গণিত প্র্যাকটিস স্টুডিও',
    desc: 'ব্যাংক ও বিসিএস গণিতের শর্টকাট কৌশল এবং লিখিত ধাপ-ভিত্তিক সমাধান।',
    href: '/math',
    category: 'practice',
    accessLabel: 'ফ্রি',
    icon: Calculator,
    examTags: ['bb-ad', 'combined-bank', 'bcs', 'primary'],
    featured: true,
  },
  {
    key: 'packs',
    title: 'রিপিট রাডার প্যাক',
    desc: 'বিগত পরীক্ষায় বারবার আসা হাই-ইয়েল্ড প্রশ্নের বিশেষ কিউরেটেড প্যাক।',
    href: '/packs',
    category: 'practice',
    accessLabel: 'ফ্রি',
    icon: Radar,
    examTags: ['bcs', 'primary', 'ntrca', 'govt'],
  },
  {
    key: 'battle',
    title: '১vs১ লাইভ কুইজ ব্যাটল',
    desc: 'বন্ধু বা সহপাঠীর সাথে লাইভ কুইজে অংশ নিয়ে গতি ও নির্ভুলতা বাড়ান।',
    href: '/battle',
    category: 'practice',
    accessLabel: 'সেভসহ ফ্রি',
    icon: Swords,
    examTags: ['bcs', 'bb-ad', 'combined-bank'],
  },
  {
    key: 'campaign',
    title: 'প্রস্তুতি ক্যাম্পেইন ও লিডারবোর্ড',
    desc: 'সাপ্তাহিক চ্যালেঞ্জে অংশ নিন এবং নিজের অবস্থান অন্যদের সাথে তুলনা করুন।',
    href: '/campaign',
    category: 'practice',
    accessLabel: 'সেভসহ ফ্রি',
    icon: Flag,
  },

  // 3. ভাষা ও লিখিত
  {
    key: 'concept-lab',
    title: 'কনসেপ্ট ল্যাব',
    desc: 'কঠিন গ্রামার, বিজ্ঞান ও অর্থনীতির মূল ধারণা সহজ ভিজ্যুয়াল কার্ডে।',
    href: '/concept-lab',
    category: 'language',
    accessLabel: 'ফ্রি',
    icon: Lightbulb,
    examTags: ['bcs', 'bb-ad', 'combined-bank'],
    featured: true,
  },
  {
    key: 'words',
    title: 'ভোকাবুলারি হাব ও ব্যারন ৩৩৩',
    desc: 'হাই-ফ্রিকোয়েন্সি ইংরেজি শব্দ, বাংলা অর্থ, সমার্থক শব্দ ও ব্যবহারের উদাহরণ।',
    href: '/high-frequency-333',
    category: 'language',
    accessLabel: 'ফ্রি',
    icon: Flame,
    examTags: ['bb-ad', 'combined-bank', 'bcs'],
    featured: true,
  },
  {
    key: 'bangla',
    title: 'বাংলা হাব ও প্রমিত বাগধারা',
    desc: 'ণ-ত্ব/ষ-ত্ব বানান, বাগধারা, কারক, শব্দ উৎস ও সাহিত্য এক জায়গায়।',
    href: '/bangla',
    category: 'language',
    accessLabel: 'ফ্রি',
    icon: BookA,
    examTags: ['bcs', 'primary', 'ntrca', 'govt'],
  },
  {
    key: 'translation',
    title: 'অনুবাদ স্টুডিও',
    desc: 'ব্যাংক ও বিসিএস লিখিত পরীক্ষার প্যাসেজ অনুবাদের নিয়মিত চর্চা।',
    href: '/translation',
    category: 'language',
    accessLabel: 'ফ্রি',
    icon: PenTool,
    examTags: ['bb-ad', 'combined-bank', 'bcs'],
  },
  {
    key: 'focus-writing',
    title: 'ফোকাস রাইটিং ও ডাটা ভল্ট',
    desc: 'ব্যাংক ও বিসিএস লিখিত রচনার জন্য যাচাইকৃত অর্থনৈতিক তথ্য ও মডেল উত্তর।',
    href: '/focus-writing',
    category: 'language',
    accessLabel: 'ফ্রি',
    icon: FileEdit,
    examTags: ['bb-ad', 'combined-bank', 'bcs'],
    featured: true,
  },

  // 4. রিভিশন ও ফোকাস
  {
    key: 'today',
    title: 'আজকের পড়া ও ডেইলি ক্যাপসুল',
    desc: 'প্রতিদিনের নির্বাচিত কারেন্ট অ্যাফেয়ার্স, ৫টি শব্দ ও ৫টি কুইজ একসাথে।',
    href: '/today',
    category: 'retention',
    accessLabel: 'ফ্রি',
    icon: Pill,
    examTags: ['bcs', 'bb-ad', 'combined-bank', 'primary', 'ntrca', 'govt'],
    featured: true,
  },
  {
    key: 'flashcards',
    title: 'SM-2 স্পেসড ফ্ল্যাশকার্ড',
    desc: 'ভুলে যাওয়ার আগেই বৈজ্ঞানিক সময়ে পুরনো শব্দ ও প্রশ্ন রিভিশনে নিয়ে আসে।',
    href: '/flashcards',
    category: 'retention',
    accessLabel: 'সেভসহ ফ্রি',
    icon: Layers,
  },
  {
    key: 'mistakes',
    title: 'স্বয়ংক্রিয় ভুলের খাতা',
    desc: 'কুইজ বা মকে ভুল করা প্রতিটি প্রশ্ন আলাদাভাবে সংরক্ষিত থাকে দ্রুত রিভিশনের জন্য।',
    href: '/mistakes',
    category: 'retention',
    accessLabel: 'সেভসহ ফ্রি',
    icon: RotateCcw,
    featured: true,
  },
  {
    key: 'notebook',
    title: 'ব্যক্তিগত নোটবুক ও প্যানিক শিট',
    desc: 'নিজের সংরক্ষিত নোটস এবং পরীক্ষার আগের রাতে ১-ক্লিকে প্রিন্ট রিভিশন শিট।',
    href: '/panic-sheet',
    category: 'retention',
    accessLabel: 'সেভসহ ফ্রি',
    icon: NotebookPen,
  },
  {
    key: 'planner',
    title: 'স্টাডি প্ল্যানার ও পোমোডোরো',
    desc: 'দৈনিক পড়ার লক্ষ্য সেট করুন এবং ফোকাস টাইমার দিয়ে মনোযোগ ধরে রাখুন।',
    href: '/planner',
    category: 'retention',
    accessLabel: 'সেভসহ ফ্রি',
    icon: CalendarCheck,
  },
  {
    key: 'pomodoro',
    title: 'পোমোডোরো ফোকাস টাইমার',
    desc: 'ফুলস্ক্রিন ডিস্ট্র্যাকশন-ফ্রি স্টাডি টাইমার এবং পড়ার সময় বিশ্লেষণ।',
    href: '/pomodoro',
    category: 'retention',
    accessLabel: 'ফ্রি',
    icon: Clock,
  },
];

const CATEGORY_TABS: Array<{ id: HubCategory; label: string }> = [
  { id: 'all', label: 'সেরা ও জনপ্রিয়' },
  { id: 'exams', label: 'পরীক্ষা ও রুটিন' },
  { id: 'practice', label: 'অনুশীলন ও মক' },
  { id: 'language', label: 'ভাষা ও লিখিত' },
  { id: 'retention', label: 'রিভিশন ও ফোকাস' },
];

interface LandingResourceHubProps {
  selectedExamId?: CanonicalExamId;
}

export default function LandingResourceHub({
  selectedExamId = DEFAULT_CANONICAL_EXAM.id,
}: LandingResourceHubProps) {
  const [activeTab, setActiveTab] = useState<HubCategory>('all');
  const activeExam = getCanonicalExam(selectedExamId);

  const visibleItems = useMemo(() => {
    if (activeTab === 'all') {
      // Show exam-matching items first, plus featured cross-exam tools (12 cards total)
      const matched = RESOURCE_ITEMS.filter(
        (item) => item.featured || item.examTags?.includes(selectedExamId)
      );
      return matched.slice(0, 12);
    }
    return RESOURCE_ITEMS.filter((item) => item.category === activeTab);
  }, [activeTab, selectedExamId]);

  return (
    <section
      id="all-resources"
      className="py-12 md:py-16 bg-[#FAF8F3] border-b border-[#C5A880]/40"
    >
      <div className="max-w-6xl mx-auto px-4">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 mb-8">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#0B5A54] bg-[#0B5A54]/10 px-3 py-1 rounded-full mb-3">
              <Compass className="w-3.5 h-3.5" aria-hidden="true" />
              সব ফিচার ও রিসোর্স
            </span>
            <h2 className="text-2xl sm:text-4xl font-black text-[#1A2E2A] mb-2 tracking-tight">
              এক প্ল্যাটফর্মেই প্রস্তুতির সব রিসোর্স
            </h2>
            <p className="text-xs sm:text-sm text-[#1A2E2A]/75 m-0 leading-relaxed">
              <span className="font-black text-[#0B5A54]">{activeExam.shortLabelBn}</span>{' '}
              পরীক্ষার জন্য প্রাসঙ্গিক বিষয় ও অনুশীলনগুলো নিচে দেওয়া হলো।
            </p>
          </div>

          <Link
            href="/prepare"
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#0B5A54] hover:text-[#0F766E] no-underline shrink-0"
          >
            <span>সব বিষয় ও সিলেবাস দেখুন</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 mb-7">
          {CATEGORY_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold shrink-0 transition-all cursor-pointer border ${
                  isActive
                    ? 'bg-[#0B5A54] text-[#FFF9EE] border-[#0B5A54] shadow-sm'
                    : 'bg-white text-[#1A2E2A]/80 border-[#C5A880]/50 hover:border-[#0B5A54] hover:text-[#0B5A54]'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Resource Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {visibleItems.map((item) => {
            const IconComp = item.icon;
            const isExamMatch = item.examTags?.includes(selectedExamId);
            return (
              <Link
                key={item.key}
                href={item.href}
                onClick={() =>
                  recordLastActivity({
                    labelBn: item.title,
                    href: item.href,
                    examId: selectedExamId,
                  })
                }
                className={`group bg-white p-5 rounded-2xl border transition-all flex flex-col justify-between no-underline shadow-2xs hover:shadow-md ${
                  isExamMatch
                    ? 'border-[#0B5A54]/45 ring-1 ring-[#0B5A54]/10 hover:border-[#0B5A54]'
                    : 'border-[#C5A880]/50 hover:border-[#0B5A54]'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2 mb-3.5">
                    <div className="w-10 h-10 rounded-xl bg-[#0B5A54] text-[#FFF9EE] flex items-center justify-center shrink-0 group-hover:bg-[#0F766E] transition-colors">
                      <IconComp className="w-5 h-5" />
                    </div>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {isExamMatch && (
                        <span className="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-50 text-[#0B5A54] border border-emerald-200">
                          প্রাসঙ্গিক
                        </span>
                      )}
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FAF8F3] text-[#1A2E2A]/75 border border-[#C5A880]/40">
                        {item.accessLabel}
                      </span>
                    </div>
                  </div>

                  <h3 className="font-black text-base text-[#1A2E2A] mb-1.5 group-hover:text-[#0B5A54] transition-colors">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#1A2E2A]/75 leading-relaxed font-normal m-0">
                    {item.desc}
                  </p>
                </div>

                <span className="mt-4 pt-3 border-t border-stone-100 text-xs font-black text-[#0B5A54] flex items-center justify-between">
                  <span>শুরু করুন</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                </span>
              </Link>
            );
          })}
        </div>

        {/* Bottom quick link bar to remaining secondary tools */}
        <div className="mt-7 bg-[#FFF9EE] border border-[#C5A880]/50 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-[#1A2E2A]">
            <CalendarClock className="w-4 h-4 text-[#0B5A54] shrink-0" aria-hidden="true" />
            <span>আরও অনুশীলন:</span>
            <div className="flex flex-wrap items-center gap-2">
              {[
                { label: 'ক্লজ টেস্ট', href: '/cloze' },
                { label: 'শুদ্ধ বানান', href: '/spelling' },
                { label: 'ইংলিশ ইডিয়মস', href: '/english/idioms' },
                { label: 'প্রস্তুতি ফিড', href: '/feed' },
                { label: 'নিউজ আর্কাইভ', href: '/news-archive' },
              ].map((extra) => (
                <Link
                  key={extra.href}
                  href={extra.href}
                  className="px-2.5 py-1 rounded-lg bg-white border border-[#C5A880]/50 text-xs font-bold text-[#0B5A54] hover:bg-[#0B5A54] hover:text-white no-underline transition-colors"
                >
                  {extra.label}
                </Link>
              ))}
            </div>
          </div>
          <Link
            href="/dashboard"
            className="text-xs font-black text-[#0B5A54] hover:underline no-underline"
          >
            আমার ড্যাশবোর্ড দেখুন &rarr;
          </Link>
        </div>
      </div>
    </section>
  );
}
