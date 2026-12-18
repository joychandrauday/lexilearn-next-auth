import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  CalendarOutlined,
  LockOutlined,
  ReadOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons';
import { addDays, getTodayEdition, isValidDateStr } from '../../../lib/today';
import { dhakaDateLabelFromStr, todayDhaka } from '../../../lib/date-dhaka';
import { toBnDigits } from '../../../lib/bn-digits';
import EventCard from '../../../components/Today/EventCard';
import TodayQuestions from '../../../components/Today/TodayQuestions';

export const dynamic = 'force-dynamic';

const shortLabel = (dateStr: string) =>
  dhakaDateLabelFromStr(dateStr, { day: 'numeric', month: 'long' });

export async function generateMetadata({
  params,
}: {
  params: Promise<{ date: string }>;
}): Promise<Metadata> {
  const { date } = await params;
  if (!isValidDateStr(date)) return { title: 'আজকের দিন' };
  const label = shortLabel(date);
  const title = `${label} GK প্রশ্ন ও বিগত বছরের প্রশ্ন | আজকের দিন`;
  const description = `${label} নিয়ে গুরুত্বপূর্ণ ঘটনা, বিগত বছরের প্রশ্ন ও বারবার আসা GK — উত্তর দিয়ে সঙ্গে সঙ্গে যাচাই করো।`;
  return {
    title,
    description,
    alternates: {
    canonical: `https://growwithowl.com/today/${date}`,
    languages: { 'bn-BD': `https://growwithowl.com/today/${date}`, bn: `https://growwithowl.com/today/${date}` },
  },
    openGraph: {
      title,
      description,
      url: `https://growwithowl.com/today/${date}`,
      siteName: 'OwlPrep by Grow With Owl',
      locale: 'bn_BD',
      type: 'article',
      images: [{ url: `https://growwithowl.com/api/og/today/${date}`, width: 1200, height: 630 }],
    },
    twitter: { card: 'summary_large_image', title, description },
  };
}

export default async function TodayDatePage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;
  if (!isValidDateStr(date)) notFound();

  const payload = await getTodayEdition(date);
  const today = todayDhaka();
  const dateLabel = dhakaDateLabelFromStr(date);
  const isToday = date === today;

  const strip = [-3, -2, -1, 0, 1, 2, 3].map((offset) => {
    const d = addDays(date, offset);
    return { date: d, isToday: d === today };
  });

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      {/* Hero */}
      <section className="bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 text-white pt-8 pb-14 px-4 relative overflow-hidden">
        <div className="max-w-3xl mx-auto relative z-10 space-y-3">
          <Link
            href="/today/archive"
            className="inline-flex items-center gap-1.5 text-[11px] font-bold text-emerald-300 hover:text-emerald-200"
          >
            <CalendarOutlined /> আজকের দিন আর্কাইভ
          </Link>
          <h1 className="text-2xl sm:text-4xl font-black m-0 tracking-tight">
            আজকের দিন
          </h1>
          <p className="text-emerald-100 text-sm sm:text-base m-0 font-semibold">
            {dateLabel}
          </p>
          {payload.events[0] ? (
            <p className="text-emerald-200/80 text-xs sm:text-sm m-0 leading-relaxed">
              {payload.events[0].summaryBn}
            </p>
          ) : (
            <p className="text-emerald-200/80 text-xs sm:text-sm m-0">
              এই তারিখে বিশেষ কোনো দিবস নেই — তাই আজ বারবার আসা GK সাজিয়েছি।
            </p>
          )}
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 -mt-8 space-y-6 relative z-10">
        {/* 7-day strip */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-2 flex items-center justify-between gap-1 overflow-x-auto">
          {strip.map((d) => {
            const active = d.date === date;
            return (
              <Link
                key={d.date}
                href={`/today/${d.date}`}
                className={`flex-1 min-w-[64px] text-center rounded-xl px-2 py-2 transition-all ${
                  active
                    ? 'bg-emerald-700 text-white font-black'
                    : 'text-gray-600 hover:bg-gray-50 font-semibold'
                }`}
              >
                <span className="block text-[10px] opacity-80">
                  {dhakaDateLabelFromStr(d.date, { weekday: 'short' })}
                </span>
                <span className="block text-sm">
                  {toBnDigits(Number(d.date.slice(8, 10)))}
                </span>
                {d.isToday ? (
                  <span className={`block text-[8px] ${active ? 'text-amber-300' : 'text-emerald-700'}`}>
                    আজ
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>

        {/* Events */}
        {payload.events.length > 0 ? (
          <section className="space-y-3">
            <h2 className="text-sm font-black text-gray-900 m-0 flex items-center gap-2">
              <CalendarOutlined className="text-emerald-700" /> আজকের ঘটনা
            </h2>
            <div className="grid gap-3">
              {payload.events.map((event: any) => (
                <EventCard key={event._id} event={event} />
              ))}
            </div>
          </section>
        ) : payload.nextEvents.length > 0 ? (
          <section className="bg-white rounded-2xl border border-gray-200 p-4">
            <h2 className="text-sm font-black text-gray-900 m-0">আগামী দিনগুলোতে আসছে</h2>
            <ul className="mt-2 space-y-1.5 list-none p-0 m-0">
              {payload.nextEvents.map((e: any) => (
                <li key={e._id} className="text-xs text-gray-600">
                  <Link
                    href={`/today/${date.slice(0, 4)}-${e.monthDay}`}
                    className="font-bold text-emerald-800 hover:underline"
                  >
                    {toBnDigits(Number(e.monthDay.slice(0, 2)))}/{toBnDigits(Number(e.monthDay.slice(3)))}
                  </Link>{' '}
                  — {e.titleBn}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Questions */}
        {payload.isFuture ? (
          <section className="bg-white rounded-2xl border border-dashed border-emerald-300 p-6 text-center">
            <LockOutlined className="text-2xl text-emerald-700" />
            <p className="text-sm font-black text-gray-800 mt-2 mb-0">প্রশ্ন এখনো লক করা</p>
            <p className="text-xs text-gray-500 mt-1 mb-0">
              {shortLabel(date)}-এর প্রশ্ন ওই দিন সকালেই খুলে যাবে।
            </p>
          </section>
        ) : (
          <section className="space-y-3">
            <h2 className="text-sm font-black text-gray-900 m-0 flex items-center gap-2">
              <ReadOutlined className="text-emerald-700" />{' '}
              {payload.topUpIds.length > 0 ? 'আজকের প্রশ্ন ও বারবার আসা GK' : 'এই দিনের প্রশ্ন'}
            </h2>
            <TodayQuestions
              date={date}
              dateLabelBn={dateLabel}
              questions={payload.questions}
              topUpIds={payload.topUpIds}
            />
            {payload.topUpIds.length > 0 ? (
              <p className="text-[11px] text-gray-500 leading-relaxed m-0 bg-amber-50 border border-amber-100 rounded-xl px-3 py-2">
                কিছু প্রশ্ন এই তারিখের সঙ্গে সরাসরি যুক্ত নয় — কিন্তু পরীক্ষায় বারবার
                এসেছে, তাই সেগুলোও রাখা হয়েছে।
              </p>
            ) : null}
          </section>
        )}

        {/* Extras on ordinary dates */}
        {(payload.extras?.word || payload.extras?.baghdhara) && (
          <section className="grid sm:grid-cols-2 gap-3">
            {payload.extras.word ? (
              <div className="bg-white rounded-2xl border border-gray-200 p-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-gray-400 m-0">
                  আজকের শব্দ
                </p>
                <p className="text-sm font-black text-gray-900 m-0 mt-1">
                  {payload.extras.word.word}
                </p>
                {payload.extras.word.bangla ? (
                  <p className="text-xs text-gray-700 m-0 mt-1">
                    <span className="text-gray-400 font-bold">বাংলা অর্থ:</span>{' '}
                    {payload.extras.word.bangla}
                  </p>
                ) : null}
                {payload.extras.word.meaning ? (
                  <p className="text-xs text-gray-600 m-0 mt-1">
                    <span className="text-gray-400 font-bold">ইংরেজি অর্থ:</span>{' '}
                    {payload.extras.word.meaning}
                  </p>
                ) : null}
                {payload.extras.word.example ? (
                  <p className="text-[11px] text-gray-500 italic m-0 mt-1.5 leading-relaxed">
                    “{payload.extras.word.example}”
                  </p>
                ) : null}
              </div>
            ) : null}
            {payload.extras.baghdhara ? (
              <div className="bg-white rounded-2xl border border-gray-200 p-4">
                <p className="text-[10px] font-black uppercase tracking-wider text-gray-400 m-0">
                  আজকের বাগধারা
                </p>
                <p className="text-sm font-black text-gray-900 m-0 mt-1">
                  {payload.extras.baghdhara.idiom}
                </p>
                <p className="text-xs text-gray-600 m-0 mt-1">
                  {payload.extras.baghdhara.meaning}
                </p>
              </div>
            ) : null}
          </section>
        )}

        {/* Practice CTA */}
        <section className="bg-gradient-to-r from-amber-50 to-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-black text-gray-900 m-0 flex items-center gap-1.5">
              <ThunderboltOutlined className="text-amber-500" /> আরও বিগত বছরের প্রশ্ন চাও?
            </p>
            <p className="text-[11px] text-gray-600 m-0 mt-1">
              যাচাই করা বিগত বছরের প্রশ্নব্যাংক — টপিক, পরীক্ষা ও বছর অনুযায়ী ফিল্টার করে প্র্যাকটিস করো।
            </p>
          </div>
          <Link
            href="/question-bank"
            className="text-xs font-black text-white bg-emerald-700 hover:bg-emerald-600 rounded-full px-4 py-2"
          >
            প্রশ্নব্যাংকে যাও
          </Link>
        </section>

        {/* Prev / next */}
        <div className="flex items-center justify-between gap-3 pb-4">
          <Link
            href={`/today/${addDays(date, -1)}`}
            className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:underline"
          >
            <ArrowLeftOutlined /> আগের দিন
          </Link>
          {isToday ? (
            <span className="text-[11px] font-bold text-gray-400">আজকের দিন</span>
          ) : (
            <Link href={`/today/${today}`} className="text-[11px] font-bold text-gray-500 hover:underline">
              আজকের পেজ
            </Link>
          )}
          <Link
            href={`/today/${addDays(date, 1)}`}
            className="flex items-center gap-1.5 text-xs font-bold text-emerald-800 hover:underline"
          >
            পরের দিন <ArrowRightOutlined />
          </Link>
        </div>
      </div>
    </div>
  );
}
