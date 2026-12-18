import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarOutlined, SearchOutlined } from '@ant-design/icons';
import { connectDb } from '../../../lib/db';
import DateEvent from '../../../lib/models/DateEvent';
import TodayEdition from '../../../lib/models/TodayEdition';
import { todayDhaka } from '../../../lib/date-dhaka';
import { toBnDigits } from '../../../lib/bn-digits';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'আজকের দিন আর্কাইভ — তারিখভিত্তিক GK ও বিগত বছরের প্রশ্ন',
  description:
    'সারা বছরের গুরুত্বপূর্ণ দিন, জাতীয় দিবস ও বিগত বছরের প্রশ্ন — তারিখ ধরে ধরে পড়ো।',
  alternates: {
    canonical: 'https://growwithowl.com/today/archive',
    languages: { 'bn-BD': 'https://growwithowl.com/today/archive', bn: 'https://growwithowl.com/today/archive' },
  },
};

const escapeRegex = (v: string) => v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const monthNameBn = (mm: string) =>
  new Intl.DateTimeFormat('bn-BD', { month: 'long' }).format(
    new Date(`2026-${mm}-15T12:00:00+06:00`)
  );

export default async function TodayArchivePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q = '' } = await searchParams;
  await connectDb();

  const filter: any = { verified: true };
  if (q.trim()) {
    const rx = new RegExp(escapeRegex(q.trim()), 'i');
    filter.$or = [{ titleBn: rx }, { titleEn: rx }, { summaryBn: rx }];
  }

  const [events, editions] = await Promise.all([
    DateEvent.find(filter).sort({ monthDay: 1, priority: -1 }).lean(),
    TodayEdition.find({}).select('date questionIds').lean(),
  ]);

  const year = todayDhaka().slice(0, 4);
  const questionCountByDate = new Map<string, number>();
  for (const ed of editions as any[]) {
    questionCountByDate.set(ed.date, (ed.questionIds || []).length);
  }

  const byMonth = new Map<string, any[]>();
  for (const e of events as any[]) {
    const mm = e.monthDay.slice(0, 2);
    if (!byMonth.has(mm)) byMonth.set(mm, []);
    byMonth.get(mm)!.push(e);
  }
  const months = [...byMonth.keys()].sort();
  const totalDays = new Set((events as any[]).map((e) => e.monthDay)).size;

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <section className="bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 text-white pt-8 pb-12 px-4">
        <div className="max-w-3xl mx-auto space-y-3">
          <h1 className="text-2xl sm:text-4xl font-black m-0 tracking-tight">
            আজকের দিন — আর্কাইভ
          </h1>
          <p className="text-emerald-200 text-xs sm:text-sm m-0 leading-relaxed">
            {toBnDigits(totalDays)}টি দিনের ঘটনা ও প্রশ্ন — তারিখ বেছে নিয়ে পড়ো। ভবিষ্যতের
            তারিখের প্রশ্ন লক থাকবে, ঘটনা আগেই পড়া যাবে।
          </p>

          <form action="/today/archive" method="GET" className="flex gap-2 pt-1">
            <div className="flex items-center gap-2 bg-white/10 border border-white/20 rounded-xl px-3 py-2 flex-1">
              <SearchOutlined className="text-emerald-200" />
              <input
                name="q"
                defaultValue={q}
                placeholder="ঘটনা খুঁজো — যেমন: বিজয় দিবস, ভাষা আন্দোলন"
                className="bg-transparent outline-none border-none text-white placeholder:text-emerald-200/50 text-xs sm:text-sm w-full"
              />
            </div>
            <button
              type="submit"
              className="text-xs font-black bg-amber-400 text-slate-900 rounded-xl px-4 hover:bg-amber-300"
            >
              খুঁজো
            </button>
          </form>
        </div>
      </section>

      <div className="max-w-3xl mx-auto px-4 -mt-6 space-y-4">
        {months.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
            <CalendarOutlined className="text-2xl text-gray-300" />
            <p className="text-sm font-bold text-gray-700 mt-2 mb-0">কিছু পাওয়া যায়নি</p>
            <p className="text-xs text-gray-500 mt-1 mb-0">
              অন্য শব্দ দিয়ে খোঁজো অথবা ফিল্টার মুছে দাও।
            </p>
          </div>
        ) : (
          months.map((mm) => {
            const monthEvents = byMonth.get(mm)!;
            const days = new Map<string, any[]>();
            for (const e of monthEvents) {
              if (!days.has(e.monthDay)) days.set(e.monthDay, []);
              days.get(e.monthDay)!.push(e);
            }
            return (
              <section
                key={mm}
                className="bg-white rounded-2xl border border-gray-200 shadow-xs overflow-hidden"
              >
                <header className="px-4 py-3 bg-emerald-50 border-b border-emerald-100 flex items-center justify-between">
                  <h2 className="text-sm font-black text-emerald-900 m-0">
                    {monthNameBn(mm)}
                  </h2>
                  <span className="text-[10px] font-bold text-emerald-700">
                    {toBnDigits(days.size)}টি দিন
                  </span>
                </header>
                <ul className="divide-y divide-gray-100 list-none m-0 p-0">
                  {[...days.entries()].map(([monthDay, dayEvents]) => {
                    const date = `${year}-${monthDay}`;
                    const isFuture = date > todayDhaka();
                    const qCount = questionCountByDate.get(date) || 0;
                    return (
                      <li key={monthDay}>
                        <Link
                          href={`/today/${date}`}
                          className="flex items-start gap-3 px-4 py-3 hover:bg-emerald-50/40 transition-colors"
                        >
                          <span className="shrink-0 w-11 h-11 rounded-xl bg-emerald-700 text-white flex flex-col items-center justify-center leading-none">
                            <span className="text-sm font-black">
                              {toBnDigits(Number(monthDay.slice(3)))}
                            </span>
                            <span className="text-[8px] opacity-80 mt-0.5">
                              {mm && monthNameBn(mm).slice(0, 3)}
                            </span>
                          </span>
                          <span className="min-w-0">
                            <span className="block text-xs sm:text-sm font-bold text-gray-900 leading-snug">
                              {dayEvents.map((e) => e.titleBn).join(' · ')}
                            </span>
                            <span className="block text-[10px] text-gray-400 mt-0.5">
                              {toBnDigits(dayEvents.length)}টা ঘটনা
                              {qCount ? ` · ${toBnDigits(qCount)}টা প্রশ্ন` : ''}
                              {isFuture ? ' · প্রশ্ন লক' : ''}
                            </span>
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </div>
  );
}
