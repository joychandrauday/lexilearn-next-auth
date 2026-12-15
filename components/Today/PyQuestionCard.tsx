'use client';

import { useState } from 'react';
import axios from 'axios';
import { Tag, Button } from 'antd';
import { toast } from 'sonner';
import {
  CheckCircleFilled,
  CloseCircleFilled,
  BookOutlined,
  CheckOutlined,
  FireOutlined,
} from '@ant-design/icons';
import { toBnDigits } from '../../lib/bn-digits';
import { registerToastOptions } from '../../lib/lead-toast';

interface Props {
  question: any;
  index: number;
  isTopUp?: boolean;
  onResult?: (index: number, isCorrect: boolean) => void;
  /** Defaults to the Today attempt endpoint; packs pass their own if needed. */
  attemptEndpoint?: string;
}

const OPTION_LETTERS = ['ক', 'খ', 'গ', 'ঘ', 'ঙ', 'চ'];

/**
 * Reusable Bangla-first PY question card.
 * Answers are checked by the server (/api/today/attempt) - never in the payload.
 */
export default function PyQuestionCard({ question, index, isTopUp, onResult, attemptEndpoint }: Props) {
  const [selected, setSelected] = useState<number | null>(null);
  const [result, setResult] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);

  const answer = async (optionIndex: number) => {
    if (selected !== null || loading) return;
    setSelected(optionIndex);
    setLoading(true);
    try {
      const res = await axios.post(attemptEndpoint || '/api/today/attempt', {
        questionId: question.sourceId || question._id,
        selectedIndex: optionIndex,
      });
      setResult(res.data);
      onResult?.(index, Boolean(res.data?.isCorrect));
    } catch (err: any) {
      toast.error(err?.response?.data?.error || 'উত্তর যাচাই করা যায়নি, আবার চেষ্টা করো');
      setSelected(null);
    } finally {
      setLoading(false);
    }
  };

  const saveToNotebook = async () => {
    setSaving(true);
    try {
      const res = await axios.post('/api/question-bank', {
        action: 'save-to-notebook',
        questionId: question._id,
      });
      if (res.data?.success) {
        setSaved(true);
        toast.success(res.data.message);
      }
    } catch (err: any) {
      if (err?.response?.data?.error === 'User login required') {
        toast.error('নোটবুকে রাখতে আগে লগইন করো', registerToastOptions());
      } else {
        toast.error('নোটবুকে রাখা যায়নি');
      }
    } finally {
      setSaving(false);
    }
  };

  const answered = selected !== null && result;

  return (
    <article className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-6 shadow-xs space-y-3">
      {/* meta row */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="w-6 h-6 rounded-lg bg-emerald-700 text-white flex items-center justify-center font-bold text-[11px]">
          {toBnDigits(index + 1)}
        </span>
        {question.topicLabelBn ? (
          <Tag color="cyan" className="font-bold text-[10px] rounded border-none m-0">
            {question.topicLabelBn}
          </Tag>
        ) : null}
        {/* One badge per card: top-up label XOR repeat info */}
        {isTopUp ? (
          <span className="text-[10px] font-bold text-slate-500 bg-slate-100 rounded-full px-2 py-0.5">
            বারবার আসা GK
          </span>
        ) : question.repeatCount > 1 ? (
          <span className="text-[10px] font-black text-amber-800 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5 flex items-center gap-1">
            <FireOutlined /> রিপিট: {toBnDigits(question.repeatCount)} বার
          </span>
        ) : null}
        {!isTopUp && question.repeatCount <= 1 && question.repeatKind === 'variant' ? (
          <span className="text-[10px] font-bold text-violet-700 bg-violet-50 border border-violet-200 rounded-full px-2 py-0.5">
            ভিন্নভাবে এসেছে
          </span>
        ) : null}
      </div>

      {/* stem */}
      <h4 className="font-bold text-sm sm:text-base text-gray-900 leading-relaxed m-0">
        {question.question}
      </h4>

      {/* options */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {(question.options || []).map((option: string, i: number) => {
          const isSelected = selected === i;
          const isCorrect = answered && i === result.answerIndex;
          const isWrongPick = answered && isSelected && !result.isCorrect;

          let style =
            'border border-gray-200 bg-gray-50 hover:bg-gray-100 text-gray-800';
          if (answered) {
            if (isCorrect) style = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-bold';
            else if (isWrongPick) style = 'border-rose-400 bg-rose-50 text-rose-950 font-bold';
            else style = 'border-gray-100 bg-gray-50 text-gray-400 opacity-70';
          } else if (isSelected) {
            style = 'border-emerald-400 bg-emerald-50 text-emerald-950';
          }

          return (
            <button
              key={i}
              disabled={selected !== null}
              onClick={() => answer(i)}
              className={`p-3 rounded-xl text-left text-xs sm:text-sm transition-all flex items-center justify-between gap-2 ${style}`}
            >
              <span className="flex items-center gap-2">
                <span className="w-5 h-5 rounded-full border border-current text-[10px] font-black flex items-center justify-center shrink-0">
                  {OPTION_LETTERS[i] || toBnDigits(i + 1)}
                </span>
                <span>{option}</span>
              </span>
              {isCorrect ? <CheckCircleFilled className="text-emerald-600" /> : null}
              {isWrongPick ? <CloseCircleFilled className="text-rose-600" /> : null}
            </button>
          );
        })}
      </div>

      {/* feedback */}
      {answered ? (
        <div
          className={`rounded-xl border p-3 text-xs sm:text-sm ${
            result.isCorrect
              ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
              : 'bg-rose-50 border-rose-200 text-rose-950'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-black flex items-center gap-1.5">
              {result.isCorrect ? (
                <>
                  <CheckCircleFilled className="text-emerald-600" /> সঠিক উত্তর!
                </>
              ) : (
                <>
                  <CloseCircleFilled className="text-rose-600" /> ভুল হয়েছে — সঠিক উত্তর:{' '}
                  <strong>{result.correctAnswer}</strong>
                </>
              )}
            </span>
            <Button
              size="small"
              icon={saved ? <CheckOutlined /> : <BookOutlined />}
              loading={saving}
              onClick={saveToNotebook}
              className="rounded-lg text-[11px] font-bold"
            >
              {saved ? 'নোটবুকে আছে' : 'নোটবুকে রাখুন'}
            </Button>
          </div>
          {!result.isCorrect && result.savedToMistakes ? (
            <p className="m-0 mt-1 text-[11px] text-rose-800">
              ভুলটি তোমার ভুলের খাতায় যোগ হয়েছে।
            </p>
          ) : null}
        </div>
      ) : null}

      {/* PY tags - only real exam/year from the bank */}
      {question.examTags?.length ? (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] text-gray-400 font-medium">এসেছিল:</span>
          {question.examTags.map((tag: string, i: number) => (
            <Tag key={i} color="gold" className="text-[10px] font-bold rounded m-0 border-none">
              {tag}
            </Tag>
          ))}
        </div>
      ) : null}
    </article>
  );
}
