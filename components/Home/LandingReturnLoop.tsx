'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Calendar,
  Clock,
  Flame,
  Radar,
  RotateCcw,
  Target,
  UserCheck,
} from 'lucide-react';

interface LandingReturnLoopProps {
  selectedTargetExam: 'bcs' | 'bank' | 'primary';
  onSelectExam: (exam: 'bcs' | 'bank' | 'primary') => void;
}

export default function LandingReturnLoop({
  selectedTargetExam,
  onSelectExam,
}: LandingReturnLoopProps) {
  return (
    <section className="py-12 md:py-16 bg-[#FFF9EE] text-[#1A2E2A] relative overflow-hidden border-b border-[#C5A880]/40">
      <div className="max-w-6xl mx-auto px-4 relative z-10">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          className="text-center max-w-2xl mx-auto mb-8"
        >
          <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider text-[#0B5A54] bg-white border border-[#C5A880]/50 px-3 py-1 rounded-full mb-3">
            <Flame className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
            দৈনিক রুটিন
          </span>
          <h2 className="text-2xl sm:text-4xl font-black text-[#1A2E2A] mb-2 tracking-tight">
            সকাল, দুপুর, রাত — তিন ধাপে ছোট রিভিশন
          </h2>
          <p className="text-xs sm:text-sm text-[#1A2E2A]/75 font-normal m-0">
            প্রতিদিন অল্প সময় দিয়েই নিয়মিত অনুশীলন চালু রাখুন।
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
              type="button"
              onClick={() => onSelectExam(tab.id as 'bcs' | 'bank' | 'primary')}
              className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer border ${
                selectedTargetExam === tab.id
                  ? 'bg-[#0B5A54] text-[#FFF9EE] border-[#0B5A54] font-black shadow-sm'
                  : 'bg-white text-[#1A2E2A] border-[#C5A880]/60 hover:border-[#0B5A54] hover:text-[#0B5A54]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          {/* Step 1 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.05 }}
            className="bg-white border border-[#C5A880]/50 p-6 rounded-2xl shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#FAF8F3] text-[#0B5A54] flex items-center justify-center font-bold mb-4 border border-[#C5A880]/60">
                <Clock className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-black uppercase tracking-wider text-[#0B5A54] block mb-1">
                সকাল ৮:০০ • ৫ মিনিট
              </span>
              <h3 className="font-black text-base text-[#1A2E2A] mb-2">
                {selectedTargetExam === 'bcs'
                  ? '৫টি বিসিএস ভোকাব ও আজকের কারেন্ট অ্যাফেয়ার্স'
                  : selectedTargetExam === 'bank'
                  ? '৫টি হাই-ফ্রিকোয়েন্সি ব্যাংক ভোকাব ও ডেইলি ক্যাপসুল'
                  : '৫টি প্রমিত বানান, বাগধারা ও দৈনিক ক্যাপসুল'}
              </h3>
              <p className="text-xs text-[#1A2E2A]/75 leading-relaxed font-normal m-0">
                দিনের শুরুতে ৫টি নির্বাচিত শব্দ ও সাম্প্রতিক তথ্য দেখে নিন।
              </p>
            </div>
            <Link
              href="/daily-capsule"
              className="mt-4 inline-flex items-center gap-1 text-xs font-black text-[#0B5A54] hover:underline no-underline"
            >
              <span>ডেইলি ক্যাপসুল খুলুন</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </motion.div>

          {/* Step 2 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.1 }}
            className="bg-white border border-[#C5A880]/50 p-6 rounded-2xl shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#FAF8F3] text-[#0B5A54] flex items-center justify-center font-bold mb-4 border border-[#C5A880]/60">
                <Target className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-black uppercase tracking-wider text-[#0B5A54] block mb-1">
                দুপুর ২:০০ • ৫ মিনিট
              </span>
              <h3 className="font-black text-base text-[#1A2E2A] mb-2">
                {selectedTargetExam === 'bcs'
                  ? 'আজকের ১০টি বিসিএস মানের MCQ চ্যালেঞ্জ'
                  : selectedTargetExam === 'bank'
                  ? 'আজকের ১০টি ম্যাথ ও ইংলিশ কুইজ'
                  : 'আজকের ১০টি প্রাইমারি/NTRCA বিগত প্রশ্ন'}
              </h3>
              <p className="text-xs text-[#1A2E2A]/75 leading-relaxed font-normal m-0">
                লাঞ্চ ব্রেকে ১০টি প্রশ্নের উত্তর দিন, তৎক্ষণাৎ ব্যাখ্যা দেখুন এবং নিজের স্কোর যাচাই করুন।
              </p>
            </div>
            <Link
              href="/daily-10"
              className="mt-4 inline-flex items-center gap-1 text-xs font-black text-[#0B5A54] hover:underline no-underline"
            >
              <span>আজকের ১০ শুরু করুন</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </motion.div>

          {/* Step 3 */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: 0.15 }}
            className="bg-white border border-[#C5A880]/50 p-6 rounded-2xl shadow-xs flex flex-col justify-between"
          >
            <div>
              <div className="w-10 h-10 rounded-xl bg-[#FAF8F3] text-[#0B5A54] flex items-center justify-center font-bold mb-4 border border-[#C5A880]/60">
                <RotateCcw className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-black uppercase tracking-wider text-[#0B5A54] block mb-1">
                রাত ১০:০০ • ৫ মিনিট
              </span>
              <h3 className="font-black text-base text-[#1A2E2A] mb-2">
                ভুলের খাতা ও ফ্ল্যাশকার্ড রিভিশন
              </h3>
              <p className="text-xs text-[#1A2E2A]/75 leading-relaxed font-normal m-0">
                সারাদিনের ভুল করা প্রশ্নগুলো রাতে একনজরে রিভিশন দিন।
              </p>
            </div>
            <Link
              href="/mistakes"
              className="mt-4 inline-flex items-center gap-1 text-xs font-black text-[#0B5A54] hover:underline no-underline"
            >
              <span>ভুলের খাতা দেখুন</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </Link>
          </motion.div>
        </div>

        {/* Weekly & Pre-Exam Return Strip */}
        <div className="bg-white border border-[#C5A880]/60 rounded-2xl p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0B5A54] text-[#FFF9EE] flex items-center justify-center shrink-0">
              <Radar className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-black text-[#1A2E2A] m-0">
                প্রতি সপ্তাহে নিজেকে যাচাই ও স্ট্রিক ধরে রাখুন
              </h3>
              <p className="text-xs text-[#1A2E2A]/75 mt-1 m-0">
                সপ্তাহান্তে ৫০ প্রশ্নের পূর্ণাঙ্গ মক, রিপিট রাডার প্যাক ও ১vs১ ব্যাটল দিয়ে নিজের অগ্রগতি মাপুন।
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              href="/mock-test"
              className="px-3.5 py-2 rounded-xl bg-[#FAF8F3] hover:bg-emerald-50 text-[#0B5A54] border border-[#0B5A54]/25 text-xs font-black no-underline inline-flex items-center gap-1.5 transition-colors"
            >
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>৫০ প্রশ্নের মক</span>
            </Link>
            <Link
              href="/login"
              className="px-3.5 py-2 rounded-xl bg-[#0B5A54] hover:bg-[#0F766E] text-[#FFF9EE] text-xs font-black no-underline inline-flex items-center gap-1.5 transition-colors"
            >
              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ফ্রি অ্যাকাউন্টে স্ট্রিক সেভ করুন</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
