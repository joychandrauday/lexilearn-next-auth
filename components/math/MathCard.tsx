'use client';

import React, { useState, useEffect } from 'react';
import {
  CheckCircleFilled,
  CloseCircleFilled,
  ThunderboltOutlined,
  BookOutlined,
  FileTextOutlined,
  FireOutlined,
  CopyOutlined,
  CheckOutlined,
  BulbOutlined,
} from '@ant-design/icons';
import { toast } from 'sonner';
import MathKatexRenderer from './MathKatexRenderer';
import { getMathTopicLabel, toBanglaDigits } from '../../lib/math/syllabus-config';

export interface SavedMathAnswer {
  selectedOption: string;
  isCorrect: boolean;
}

interface MathCardProps {
  problem: any;
  userEmail?: string;
  savedAnswer?: SavedMathAnswer;
  onAnswerAttempt?: (problemId: string, selectedOption: string, isCorrect: boolean) => void;
  onSaveToNotebook?: (problem: any) => void;
  questionNumber?: number;
}

function saveGuestMistakeToLocal(problem: any, selectedOption: string) {
  if (typeof window === 'undefined') return;
  try {
    const key = 'owlprep_guest_math_mistakes';
    const raw = window.localStorage.getItem(key);
    const list: any[] = raw ? JSON.parse(raw) : [];
    const filtered = list.filter((item) => item.problemId !== problem._id);
    filtered.unshift({
      problemId: problem._id,
      stream: problem.stream,
      topic: problem.topic,
      question: problem.question,
      selectedOption,
      correctAnswer: problem.correctAnswer,
      savedAt: new Date().toISOString(),
    });
    window.localStorage.setItem(key, JSON.stringify(filtered.slice(0, 50)));
  } catch {
    // ignore storage quota errors
  }
}

export default function MathCard({
  problem,
  userEmail,
  savedAnswer,
  onAnswerAttempt,
  onSaveToNotebook,
  questionNumber,
}: MathCardProps) {
  const [selectedOption, setSelectedOption] = useState<string | null>(
    savedAnswer?.selectedOption ?? null
  );
  const [isAnswered, setIsAnswered] = useState<boolean>(Boolean(savedAnswer));
  const [activeSolutionTab, setActiveSolutionTab] = useState<'shortcut' | 'detailed'>(
    problem.shortcutSolution ? 'shortcut' : 'detailed'
  );
  const [copied, setCopied] = useState(false);

  // Sync lock when savedAnswer changes or question changes
  useEffect(() => {
    if (savedAnswer) {
      setSelectedOption(savedAnswer.selectedOption);
      setIsAnswered(true);
    } else {
      setSelectedOption(null);
      setIsAnswered(false);
    }
    setActiveSolutionTab(problem.shortcutSolution ? 'shortcut' : 'detailed');
  }, [problem._id, problem.shortcutSolution, savedAnswer]);

  const isCorrect = selectedOption === problem.correctAnswer;

  const handleSelectOption = async (option: string) => {
    if (isAnswered) return;

    const correct = option === problem.correctAnswer;
    setSelectedOption(option);
    setIsAnswered(true);
    onAnswerAttempt?.(problem._id, option, correct);

    if (!correct && !userEmail) {
      saveGuestMistakeToLocal(problem, option);
    }

    try {
      await fetch('/api/math/questions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          problemId: problem._id,
          isCorrect: correct,
          userEmail,
          selectedAnswer: option,
        }),
      });
    } catch {
      // Telemetry error silently caught
    }
  };

  const handleCopy = () => {
    const textToCopy = `${problem.question}\nOptions:\n${(problem.options || []).join('\n')}\nCorrect Answer: ${problem.correctAnswer}\n\nSolution:\n${problem.detailedSolution}`;
    navigator.clipboard.writeText(textToCopy);
    setCopied(true);
    toast.success('প্রশ্ন ও সমাধান কপি হয়েছে');
    setTimeout(() => setCopied(false), 2000);
  };

  const topicLabel = getMathTopicLabel(problem.stream, problem.topic || '');
  const difficultyLabel =
    problem.difficulty === 'easy'
      ? 'সহজ'
      : problem.difficulty === 'medium'
      ? 'মধ্যম'
      : 'কঠিন';

  return (
    <article className="bg-white border border-[#C5A880]/70 rounded-2xl p-4 sm:p-6 shadow-sm">
      {/* Top Metadata Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3 pb-3 border-b border-stone-200">
        <div className="flex flex-wrap items-center gap-2">
          {typeof questionNumber === 'number' && (
            <span className="px-2 py-0.5 rounded-md bg-[#0B5A54] text-[#FFF9EE] text-xs font-bold">
              #{toBanglaDigits(questionNumber)}
            </span>
          )}

          <span className="px-2.5 py-0.5 rounded-full bg-[#FFF9EE] border border-[#C5A880]/70 text-[#1A2E2A] text-xs font-semibold">
            {topicLabel}
          </span>

          <span className="px-2 py-0.5 rounded-full bg-stone-100 text-stone-700 text-xs font-medium">
            {difficultyLabel}
          </span>

          {problem.isTopFrequent && (
            <span className="px-2 py-0.5 rounded-full bg-amber-50 border border-amber-300 text-amber-900 text-xs font-semibold inline-flex items-center gap-1">
              <FireOutlined /> কমন টপিক
            </span>
          )}

          {(problem.tier === 'written' || problem.tier === 'both') && (
            <span className="px-2 py-0.5 rounded-full bg-teal-50 border border-teal-300 text-[#0B5A54] text-xs font-semibold inline-flex items-center gap-1">
              <FileTextOutlined /> লিখিত সমাধানযুক্ত
            </span>
          )}
        </div>

        {/* Action buttons (44px touch targets) */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleCopy}
            aria-label="প্রশ্ন ও সমাধান কপি করুন"
            className="min-h-[44px] min-w-[44px] rounded-lg flex items-center justify-center text-stone-600 hover:text-[#0B5A54] hover:bg-[#FFF9EE] transition-colors cursor-pointer"
          >
            {copied ? <CheckOutlined className="text-[#0B5A54]" /> : <CopyOutlined />}
          </button>
          {onSaveToNotebook && (
            <button
              type="button"
              onClick={() => onSaveToNotebook(problem)}
              aria-label="নোটবুকে সংরক্ষণ করুন"
              title="নোটবুকে সংরক্ষণ করুন"
              className="min-h-[44px] px-3 rounded-lg flex items-center gap-1.5 text-xs font-semibold text-[#0B5A54] bg-[#FFF9EE] border border-[#C5A880]/70 hover:bg-[#0B5A54] hover:text-[#FFF9EE] transition-colors cursor-pointer"
            >
              <BookOutlined />
              <span className="hidden sm:inline">নোটবুকে সেভ</span>
            </button>
          )}
        </div>
      </div>

      {/* Exam Tags */}
      {problem.examTags && problem.examTags.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 mb-3">
          {problem.examTags.map((tag: string, idx: number) => (
            <span
              key={idx}
              className="text-[11px] font-medium px-2 py-0.5 rounded bg-[#FFF9EE] text-[#1A2E2A] border border-[#C5A880]/60"
            >
              {tag}
            </span>
          ))}
        </div>
      )}

      {/* Question Text */}
      <div className="text-base sm:text-lg font-semibold text-[#1A2E2A] leading-relaxed mb-4">
        <MathKatexRenderer content={problem.question} variant="light" />
      </div>

      {/* MCQ Options Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
        {(problem.options || []).map((option: string, idx: number) => {
          const optionLetters = ['A', 'B', 'C', 'D', 'E'];
          const isSelected = selectedOption === option;
          const isCorrectOption = option === problem.correctAnswer;

          let btnStyle =
            'border-stone-300 bg-[#FFF9EE]/60 text-[#1A2E2A] hover:border-[#0B5A54] hover:bg-[#FFF9EE]';

          if (isAnswered) {
            if (isCorrectOption) {
              btnStyle =
                'border-emerald-700 bg-emerald-50 text-emerald-950 font-semibold';
            } else if (isSelected && !isCorrectOption) {
              btnStyle = 'border-rose-700 bg-rose-50 text-rose-950 font-semibold';
            } else {
              btnStyle = 'border-stone-200 bg-stone-50 text-stone-500';
            }
          }

          return (
            <button
              key={idx}
              type="button"
              disabled={isAnswered}
              onClick={() => handleSelectOption(option)}
              className={`min-h-[44px] flex items-center justify-between px-3.5 py-2.5 rounded-xl border text-left transition-colors ${
                isAnswered ? 'cursor-default' : 'cursor-pointer'
              } ${btnStyle}`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="w-7 h-7 rounded-full bg-white flex items-center justify-center text-xs font-mono font-bold text-[#1A2E2A] border border-stone-300 shrink-0">
                  {optionLetters[idx] || idx + 1}
                </span>
                <span className="text-sm font-medium break-words">
                  <MathKatexRenderer content={option} variant="light" />
                </span>
              </div>

              {isAnswered && isCorrectOption && (
                <CheckCircleFilled className="text-emerald-700 text-lg ml-2 shrink-0" />
              )}
              {isAnswered && isSelected && !isCorrectOption && (
                <CloseCircleFilled className="text-rose-700 text-lg ml-2 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Answer & Explanation Box */}
      {isAnswered && (
        <div className="mt-4 pt-4 border-t border-stone-200">
          {/* Feedback Banner */}
          <div
            className={`p-3 rounded-xl mb-3 flex flex-wrap items-center justify-between gap-2 border ${
              isCorrect
                ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                : 'bg-rose-50 border-rose-300 text-rose-950'
            }`}
          >
            <div className="flex items-center gap-2 font-semibold text-sm">
              {isCorrect ? (
                <>
                  <CheckCircleFilled className="text-emerald-700 text-base shrink-0" />
                  <span>সঠিক উত্তর!</span>
                </>
              ) : (
                <>
                  <CloseCircleFilled className="text-rose-700 text-base shrink-0" />
                  <span>ভুল উত্তর! সঠিক উত্তর: {problem.correctAnswer}</span>
                </>
              )}
            </div>
            {!isCorrect && (
              <span className="text-xs font-medium px-2.5 py-0.5 rounded-full bg-white border border-rose-300 text-rose-900">
                {userEmail
                  ? 'ভুলের খাতায় সংরক্ষিত'
                  : 'এই ডিভাইসে সেভ হয়েছে — লগইন করলে সব ডিভাইসে থাকবে'}
              </span>
            )}
          </div>

          {/* Solution Method Toggles */}
          <div className="flex flex-wrap items-center gap-2 mb-3">
            {problem.shortcutSolution && (
              <button
                type="button"
                onClick={() => setActiveSolutionTab('shortcut')}
                className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeSolutionTab === 'shortcut'
                    ? 'bg-[#0B5A54] text-[#FFF9EE]'
                    : 'bg-stone-100 text-[#1A2E2A] hover:bg-stone-200'
                }`}
              >
                <ThunderboltOutlined />
                <span>৩০-সেকেন্ড শর্টকাট</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveSolutionTab('detailed')}
              className={`min-h-[44px] px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeSolutionTab === 'detailed'
                  ? 'bg-[#0B5A54] text-[#FFF9EE]'
                  : 'bg-stone-100 text-[#1A2E2A] hover:bg-stone-200'
              }`}
            >
              <FileTextOutlined />
              <span>বিস্তারিত সমাধান</span>
            </button>
          </div>

          {/* Solution Content */}
          <div className="bg-[#FFF9EE] border border-[#C5A880]/70 rounded-xl p-4 text-sm text-[#1A2E2A] leading-relaxed">
            {activeSolutionTab === 'shortcut' && problem.shortcutSolution ? (
              <div>
                <div className="flex items-center gap-1.5 text-[#0B5A54] font-bold mb-2 text-xs">
                  <BulbOutlined />
                  <span>দ্রুত সমাধান কৌশল:</span>
                </div>
                <MathKatexRenderer content={problem.shortcutSolution} variant="light" />
              </div>
            ) : (
              <div>
                <div className="flex items-center gap-1.5 text-[#0B5A54] font-bold mb-2 text-xs">
                  <FileTextOutlined />
                  <span>ধাপভিত্তিক সমাধান:</span>
                </div>
                <MathKatexRenderer content={problem.detailedSolution} variant="light" />
              </div>
            )}
          </div>
        </div>
      )}
    </article>
  );
}
