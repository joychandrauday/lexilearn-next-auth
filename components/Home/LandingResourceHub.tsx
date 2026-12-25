import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Award,
  BookA,
  BookMarked,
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
import LandingResourceTabs from './LandingResourceTabs';
import { RESOURCE_ITEMS, type ResourceItemData } from './resource-items';

const ICON_MAP: Record<ResourceItemData['iconKey'], React.ComponentType<{ className?: string }>> = {
  award: Award,
  target: Target,
  landmark: Landmark,
  'book-marked': BookMarked,
  'graduation-cap': GraduationCap,
  briefcase: Briefcase,
  zap: Zap,
  database: Database,
  'scroll-text': ScrollText,
  timer: Timer,
  calculator: Calculator,
  radar: Radar,
  swords: Swords,
  flag: Flag,
  lightbulb: Lightbulb,
  flame: Flame,
  'book-a': BookA,
  'pen-tool': PenTool,
  'file-edit': FileEdit,
  pill: Pill,
  layers: Layers,
  'rotate-ccw': RotateCcw,
  'notebook-pen': NotebookPen,
  'calendar-check': CalendarCheck,
  clock: Clock,
};

interface LandingResourceHubProps {
  selectedExamId?: CanonicalExamId;
}

export default function LandingResourceHub({
  selectedExamId = DEFAULT_CANONICAL_EXAM.id,
}: LandingResourceHubProps) {
  const activeExam = getCanonicalExam(selectedExamId);
  const defaultItems = RESOURCE_ITEMS.filter(
    (item) => item.featured || item.examTags?.includes(selectedExamId)
  ).slice(0, 12);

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
            prefetch={false}
            className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-black text-[#0B5A54] hover:text-[#0F766E] no-underline shrink-0"
          >
            <span>সব বিষয় ও সিলেবাস দেখুন</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>

        <LandingResourceTabs selectedExamId={selectedExamId}>
          {defaultItems.map((item) => {
            const IconComp = ICON_MAP[item.iconKey];
            const isExamMatch = item.examTags?.includes(selectedExamId);
            return (
              <Link
                key={item.key}
                href={item.href}
                prefetch={false}
                data-hub-title={item.title}
                data-hub-href={item.href}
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
        </LandingResourceTabs>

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
                  prefetch={false}
                  className="px-2.5 py-1 rounded-lg bg-white border border-[#C5A880]/50 text-xs font-bold text-[#0B5A54] hover:bg-[#0B5A54] hover:text-white no-underline transition-colors"
                >
                  {extra.label}
                </Link>
              ))}
            </div>
          </div>
          <Link
            href="/dashboard"
            prefetch={false}
            className="text-xs font-black text-[#0B5A54] hover:underline no-underline"
          >
            আমার ড্যাশবোর্ড দেখুন &rarr;
          </Link>
        </div>
      </div>
    </section>
  );
}
