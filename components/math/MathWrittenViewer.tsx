'use client';

import React, { useState } from 'react';
import {
  FileTextOutlined,
  CheckCircleOutlined,
  CopyOutlined,
  CheckOutlined,
  InfoCircleOutlined,
  BookOutlined,
  EyeOutlined,
  EyeInvisibleOutlined,
} from '@ant-design/icons';
import { toast } from 'sonner';
import MathKatexRenderer from './MathKatexRenderer';
import { getMathTopicLabel, toBanglaDigits } from '../../lib/math/syllabus-config';

interface MathWrittenViewerProps {
  problems: any[];
  userEmail?: string;
  onSaveToNotebook?: (problem: any) => void;
  onResetFilters?: () => void;
}

export default function MathWrittenViewer({
  problems,
  onSaveToNotebook,
  onResetFilters,
}: MathWrittenViewerProps) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCopy = (problem: any) => {
    const textToCopy = `Question:\n${problem.question}\n\nWritten Solution:\n${problem.detailedSolution}`;
    navigator.clipboard.writeText(textToCopy);
    setCopiedId(problem._id);
    toast.success('লিখিত সমাধান কপি হয়েছে');
    setTimeout(() => setCopiedId(null), 2000);
  };

  const writtenProblems = problems.filter(
    (p) => p.tier === 'written' || p.tier === 'both'
  );

  if (writtenProblems.length === 0) {
    return (
      <div className="text-center py-12 px-4 bg-white border border-[#C5A880]/70 rounded-2xl">
        <FileTextOutlined className="text-4xl text-stone-400 mb-3" />
        <h3 className="text-[#1A2E2A] font-bold text-base mb-1">
          কোন লিখিত গণিত পাওয়া যায়নি
        </h3>
        <p className="text-stone-600 text-xs mb-4">
          ফিল্টার পরিবর্তন করুন অথবা রিসেট করে সব লিখিত প্রশ্ন দেখুন।
        </p>
        {onResetFilters && (
          <button
            type="button"
            onClick={onResetFilters}
            className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#0B5A54] text-[#FFF9EE] text-sm font-bold hover:bg-[#0F766E] transition-colors cursor-pointer"
          >
            সকল ফিল্টার রিসেট করুন
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Notice Banner */}
      <div className="bg-[#FFF9EE] border border-[#C5A880] rounded-2xl p-4 flex items-start gap-3">
        <InfoCircleOutlined className="text-[#0B5A54] text-lg mt-0.5 shrink-0" />
        <div className="text-xs sm:text-sm text-[#1A2E2A] leading-relaxed">
          <strong className="text-[#0B5A54]">লিখিত গণিত অনুশীলন:</strong> আগে নিজে খাতায় ধাপগুলো লিখে সমাধান করুন, তারপর <strong>&ldquo;সমাধান দেখুন&rdquo;</strong> বাটনে ক্লিক করে পূর্ণাঙ্গ ধাপ মিলিয়ে নিন।
        </div>
      </div>

      {writtenProblems.map((problem, index) => {
        const problemKey = problem._id || String(index);
        const isRevealed = Boolean(revealedIds[problemKey]);
        const topicLabel = getMathTopicLabel(problem.stream, problem.topic || '');

        return (
          <article
            key={problemKey}
            className="bg-white border border-[#C5A880]/70 rounded-2xl p-4 sm:p-6 shadow-sm"
          >
            {/* Header */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 mb-4 border-b border-stone-200">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-md bg-[#0B5A54] text-[#FFF9EE] font-bold text-xs">
                  #{toBanglaDigits(index + 1)}
                </span>

                <span className="px-2.5 py-0.5 rounded-full bg-[#FFF9EE] border border-[#C5A880]/70 text-[#1A2E2A] text-xs font-semibold">
                  {topicLabel}
                </span>

                {problem.examTags?.map((tag: string, tIdx: number) => (
                  <span
                    key={tIdx}
                    className="text-[11px] font-medium px-2 py-0.5 rounded bg-stone-100 text-stone-700"
                  >
                    {tag}
                  </span>
                ))}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => handleCopy(problem)}
                  className="min-h-[44px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold text-stone-700 hover:bg-[#FFF9EE] hover:text-[#0B5A54] transition-colors cursor-pointer"
                >
                  {copiedId === problem._id ? (
                    <CheckOutlined className="text-[#0B5A54]" />
                  ) : (
                    <CopyOutlined />
                  )}
                  <span>কপি</span>
                </button>
                {onSaveToNotebook && (
                  <button
                    type="button"
                    onClick={() => onSaveToNotebook(problem)}
                    aria-label="নোটবুকে সংরক্ষণ করুন"
                    className="min-h-[44px] px-3 rounded-lg inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B5A54] bg-[#FFF9EE] border border-[#C5A880]/70 hover:bg-[#0B5A54] hover:text-[#FFF9EE] transition-colors cursor-pointer"
                  >
                    <BookOutlined />
                    <span className="hidden sm:inline">সেভ</span>
                  </button>
                )}
              </div>
            </div>

            {/* Problem Statement */}
            <h3 className="text-base sm:text-lg font-semibold text-[#1A2E2A] mb-4 leading-relaxed bg-[#FFF9EE] p-4 rounded-xl border border-[#C5A880]/60 m-0">
              <MathKatexRenderer content={problem.question} variant="light" />
            </h3>

            {/* Reveal Toggle Button */}
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                aria-expanded={isRevealed}
                onClick={() => toggleReveal(problemKey)}
                className={`min-h-[44px] px-4 py-2 rounded-xl text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  isRevealed
                    ? 'bg-stone-100 text-[#1A2E2A] hover:bg-stone-200'
                    : 'bg-[#0B5A54] text-[#FFF9EE] hover:bg-[#0F766E]'
                }`}
              >
                {isRevealed ? <EyeInvisibleOutlined /> : <EyeOutlined />}
                <span>{isRevealed ? 'সমাধান লুকান' : 'সমাধান দেখুন'}</span>
              </button>
            </div>

            {/* Collapsible Written Solution Breakdown */}
            {isRevealed && (
              <div className="mt-4 bg-[#FFF9EE] border border-[#C5A880] rounded-xl p-4 sm:p-5">
                <div className="flex items-center gap-2 text-[#0B5A54] font-bold text-sm mb-3 pb-2 border-b border-[#C5A880]/50">
                  <CheckCircleOutlined />
                  <span>ধাপভিত্তিক পূর্ণাঙ্গ লিখিত সমাধান</span>
                </div>

                <div className="text-sm sm:text-base text-[#1A2E2A] leading-relaxed space-y-2">
                  <MathKatexRenderer content={problem.detailedSolution} variant="light" />
                </div>

                <div className="mt-4 pt-3 border-t border-[#C5A880]/50 flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-stone-700">চূড়ান্ত উত্তর:</span>
                  <span className="text-sm font-bold text-[#0B5A54] font-mono bg-white px-3 py-1 rounded-lg border border-[#C5A880]">
                    {problem.correctAnswer}
                  </span>
                </div>
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}
