'use client';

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
  Clock,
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
import type { CanonicalExamId } from '../../lib/config/exams';
import { RESOURCE_ITEMS, type HubCategory, type ResourceItemData } from './resource-items';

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

export default function LandingResourceCategoryGrid({
  category,
  selectedExamId,
}: {
  category: Exclude<HubCategory, 'all'>;
  selectedExamId: CanonicalExamId;
}) {
  const visibleItems = RESOURCE_ITEMS.filter((item) => item.category === category);

  return (
    <>
      {visibleItems.map((item) => {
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
    </>
  );
}
