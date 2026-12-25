'use client';

import React, { useState } from 'react';
import dynamic from 'next/dynamic';
import type { CanonicalExamId } from '../../lib/config/exams';
import { recordLastActivity } from '../../lib/utils/activity-tracker';
import type { HubCategory } from './resource-items';

export type { HubCategory };

const LandingResourceCategoryGrid = dynamic(
  () => import('./LandingResourceCategoryGrid'),
  { ssr: false }
);

const CATEGORY_TABS: Array<{ id: HubCategory; label: string }> = [
  { id: 'all', label: 'সেরা ও জনপ্রিয়' },
  { id: 'exams', label: 'পরীক্ষা ও রুটিন' },
  { id: 'practice', label: 'অনুশীলন ও মক' },
  { id: 'language', label: 'ভাষা ও লিখিত' },
  { id: 'retention', label: 'রিভিশন ও ফোকাস' },
];

export default function LandingResourceTabs({
  selectedExamId,
  children,
}: {
  selectedExamId: CanonicalExamId;
  children: React.ReactNode;
}) {
  const [activeTab, setActiveTab] = useState<HubCategory>('all');

  const handleGridClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const anchor = (e.target as HTMLElement | null)?.closest('a[data-hub-title]');
    if (!anchor) return;
    const labelBn = anchor.getAttribute('data-hub-title') || '';
    const href = anchor.getAttribute('data-hub-href') || '';
    if (labelBn && href) {
      recordLastActivity({ labelBn, href, examId: selectedExamId });
    }
  };

  return (
    <div>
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
      <div
        onClick={handleGridClick}
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5"
      >
        {activeTab === 'all' ? (
          children
        ) : (
          <LandingResourceCategoryGrid
            category={activeTab}
            selectedExamId={selectedExamId}
          />
        )}
      </div>
    </div>
  );
}
