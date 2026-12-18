'use client';

import React from 'react';
import { BankOutlined, ReadOutlined, CrownOutlined } from '@ant-design/icons';
import { MATH_STREAMS, toBanglaDigits } from '../../lib/math/syllabus-config';
import type { StreamCountsMap } from '../../lib/math/get-math-initial-data';

interface MathStreamSelectorProps {
  activeStream: 'bank' | 'bcs' | 'primary_ntrca';
  onSelectStream: (stream: 'bank' | 'bcs' | 'primary_ntrca') => void;
  streamCounts?: StreamCountsMap;
}

const STREAM_ITEMS = [
  { key: 'bank' as const, shortBn: 'ব্যাংক ম্যাথ', mediumLabel: 'EN', icon: BankOutlined },
  { key: 'bcs' as const, shortBn: 'বিসিএস গণিত', mediumLabel: 'BN', icon: ReadOutlined },
  { key: 'primary_ntrca' as const, shortBn: 'প্রাথমিক ও নিবন্ধন', mediumLabel: 'BN', icon: CrownOutlined },
];

export default function MathStreamSelector({
  activeStream,
  onSelectStream,
  streamCounts,
}: MathStreamSelectorProps) {
  return (
    <div
      role="tablist"
      aria-label="পরীক্ষার ট্র্যাক নির্বাচন"
      className="grid grid-cols-1 sm:grid-cols-3 gap-2.5"
    >
      {STREAM_ITEMS.map(({ key, shortBn, mediumLabel, icon: Icon }) => {
        const isActive = activeStream === key;
        const counts = streamCounts?.[key];
        const config = MATH_STREAMS[key];

        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelectStream(key)}
            className={`min-h-[52px] text-left px-3.5 py-2.5 rounded-xl border transition-colors flex items-center justify-between gap-2.5 cursor-pointer ${
              isActive
                ? 'bg-[#0B5A54] text-[#FFF9EE] border-[#0B5A54] shadow-sm'
                : 'bg-white text-[#1A2E2A] border-[#C5A880]/70 hover:border-[#0B5A54]/60 hover:bg-[#FFF9EE]'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 text-base ${
                  isActive ? 'bg-white/15 text-[#FFF9EE]' : 'bg-[#FFF9EE] text-[#0B5A54] border border-[#C5A880]/50'
                }`}
              >
                <Icon />
              </span>
              <div className="min-w-0">
                <div className="font-bold text-sm truncate flex items-center gap-1.5">
                  <span>{shortBn}</span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                      isActive ? 'bg-white/20 text-[#FFF9EE]' : 'bg-stone-100 text-stone-700'
                    }`}
                  >
                    {mediumLabel}
                  </span>
                </div>
                <p
                  className={`text-[11px] truncate m-0 ${
                    isActive ? 'text-[#FFF9EE]/85' : 'text-stone-600'
                  }`}
                >
                  {counts
                    ? `${toBanglaDigits(counts.mcq)} MCQ · ${toBanglaDigits(counts.written)} লিখিত · ${toBanglaDigits(counts.formulas)} সূত্র`
                    : config.titleEn}
                </p>
              </div>
            </div>
          </button>
        );
      })}
    </div>
  );
}
