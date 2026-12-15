'use client';

import { useMemo, useState } from 'react';
import { Button } from 'antd';
import { ShareAltOutlined, TrophyOutlined } from '@ant-design/icons';
import { toast } from 'sonner';
import PyQuestionCard from './PyQuestionCard';
import { toBnDigits } from '../../lib/bn-digits';

interface Props {
  date: string;
  dateLabelBn: string;
  questions: any[];
  topUpIds: string[];
}

export default function TodayQuestions({ date, dateLabelBn, questions, topUpIds }: Props) {
  const [results, setResults] = useState<Record<number, boolean>>({});

  const onResult = (index: number, isCorrect: boolean) => {
    setResults((prev) => ({ ...prev, [index]: isCorrect }));
  };

  const { answered, correct } = useMemo(() => {
    const values = Object.values(results);
    return { answered: values.length, correct: values.filter(Boolean).length };
  }, [results]);

  const copyShare = () => {
    const text = `আজকের দিন · ${dateLabelBn}
━━━━━━━━━━━━━━
মোট ${toBnDigits(questions.length)} টির মধ্যে ${toBnDigits(correct)} টা ঠিক
বিগত বছরের প্রশ্নসহ প্রতিদিনের সেট:
https://growwithowl.com/today/${date}
#OwlPrep #BCS #ব্যাংক_জব`;
    navigator.clipboard.writeText(text);
    toast.success('শেয়ার করার টেক্সট কপি হয়েছে! ফেসবুকে পেস্ট করো');
  };

  if (questions.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-gray-200 p-6 text-center">
        <p className="text-sm font-bold text-gray-700 m-0">আজকের প্রশ্ন তৈরি হচ্ছে…</p>
        <p className="text-xs text-gray-500 mt-1 mb-0">একটু পরে আবার দেখো।</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {questions.map((q, i) => (
        <PyQuestionCard
          key={q.sourceId || q._id || i}
          question={q}
          index={i}
          isTopUp={topUpIds.includes(q.sourceId)}
          onResult={onResult}
        />
      ))}

      {/* score line */}
      <div className="bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-900 text-white rounded-2xl p-5 sm:p-6 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-amber-300 text-xs font-bold">
              <TrophyOutlined /> আজকের স্কোর
            </div>
            <p className="text-xl sm:text-2xl font-black m-0 mt-1">
              মোট {toBnDigits(questions.length)} টির মধ্যে {toBnDigits(correct)} টা ঠিক
            </p>
            <p className="text-[11px] text-emerald-200/80 m-0 mt-1">
              {answered === 0
                ? 'এখনো কোনো উত্তর দাওনি — উপরের প্রশ্নগুলো থেকে উত্তর দাও।'
                : `উত্তর দিয়েছ ${toBnDigits(answered)} টি · বাকি ${toBnDigits(questions.length - answered)} টি`}
            </p>
            <p className="text-[11px] text-emerald-200/80 m-0 mt-1">
              হারিয়ে যাবে না — ভুলগুলো নিয়মিত রিভিশনের খাতায় যোগ হয়।
            </p>
          </div>
          <Button
            icon={<ShareAltOutlined />}
            disabled={answered === 0}
            onClick={copyShare}
            className="rounded-xl font-bold border-none bg-amber-400 hover:bg-amber-300 text-slate-900"
          >
            স্কোর শেয়ার
          </Button>
        </div>
      </div>
    </div>
  );
}
