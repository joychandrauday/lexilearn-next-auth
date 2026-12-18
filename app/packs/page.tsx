import type { Metadata } from 'next';
import Link from 'next/link';
import { BookOutlined, TrophyOutlined } from '@ant-design/icons';
import { connectDb } from '../../lib/db';
import Pack from '../../lib/models/Pack';
import QuestionBankItem from '../../lib/models/QuestionBank';
import { toBnDigits } from '../../lib/bn-digits';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema } from '../../lib/seo/schema';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'রিপিট রাডার প্যাক — বারবার আসা প্রশ্নের সেট',
  description:
    'বারবার পরীক্ষায় আসা প্রশ্নের সাজানো প্যাক — প্রতিটিতে আসল পরীক্ষা ও সালের ট্যাগ, উত্তর দিয়ে সঙ্গে সঙ্গে যাচাই।',
  alternates: {
    canonical: 'https://growwithowl.com/packs',
    languages: { 'bn-BD': 'https://growwithowl.com/packs', bn: 'https://growwithowl.com/packs' },
  },
};

const SERIES_LABEL: Record<string, string> = {
  repeat: 'রিপিট রাডার',
  vocab: 'ভোকাবুলারি প্যাক',
  baghdara: 'বাগধারা প্যাক',
  date: 'আজকের দিন প্যাক',
  numeric: 'সংখ্যা প্যাক',
};

export default async function PacksPage() {
  await connectDb();
  const packs = await Pack.find({}).sort({ series: 1, number: 1 }).lean();

  const bySeries = new Map<string, any[]>();
  for (const p of packs as any[]) {
    if (!bySeries.has(p.series)) bySeries.set(p.series, []);
    bySeries.get(p.series)!.push(p);
  }

  // 2–3 sample stems per pack so the index shows real content, not shell cards.
  const sampleIds = [...new Set((packs as any[]).flatMap((p) => (p.sourceIds || []).slice(0, 3)))];
  const sampleDocs = sampleIds.length
    ? await QuestionBankItem.find({ sourceId: { $in: sampleIds } }).select('sourceId question').lean()
    : [];
  const stemById = new Map((sampleDocs as any[]).map((d) => [d.sourceId, d.question]));

  return (
    <div className="min-h-screen bg-gray-50 pb-20">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'হোম', url: '/' },
          { name: 'রিপিট রাডার প্যাক', url: '/packs' },
        ])}
      />
      <section className="bg-gradient-to-br from-emerald-950 via-emerald-900 to-slate-950 text-white pt-8 pb-14 px-4">
        <div className="max-w-4xl mx-auto space-y-3">
          <h1 className="text-2xl sm:text-4xl font-black m-0 tracking-tight">
            রিপিট রাডার প্যাক
          </h1>
          <p className="text-emerald-200 text-xs sm:text-sm m-0 leading-relaxed max-w-2xl">
            যে প্রশ্নগুলো একবার নয়, বারবার পরীক্ষায় এসেছে। প্রতিটি প্যাকে আসল
            পরীক্ষা ও সালের ট্যাগসহ প্রশ্ন — উত্তর দেওয়ার পরেই সঠিক উত্তর দেখা যায়।
            ফেসবুক গ্রুপ পোস্টে প্যাকের প্রথম অংশ থাকে, বাকি প্রশ্ন আর উত্তর এখানে।
          </p>
        </div>
      </section>

      <div className="max-w-4xl mx-auto px-4 mt-6 space-y-6 relative z-10">
        {packs.length === 0 ? (
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
            <BookOutlined className="text-3xl text-gray-300" />
            <p className="text-sm font-black text-gray-800 mt-3 mb-0">এখনো কোনো প্যাক নেই</p>
            <p className="text-xs text-gray-500 mt-1 mb-0">
              প্রশ্নব্যাংক ইমপোর্ট হলে প্যাকগুলো এখানে চলে আসবে।
            </p>
          </div>
        ) : (
          [...bySeries.entries()].map(([series, list]) => (
            <section key={series} className="space-y-3">
              <h2 className="text-sm font-black text-gray-900 m-0 flex items-center gap-2">
                <TrophyOutlined className="text-amber-500" />
                {SERIES_LABEL[series] || series}
                <span className="text-[10px] font-bold text-gray-400">
                  {toBnDigits(list.length)}টা প্যাক
                </span>
              </h2>
              <div className="grid sm:grid-cols-2 gap-3">
                {list.map((p) => (
                  <Link
                    key={String(p._id)}
                    href={`/packs/${p.slug}`}
                    className="bg-white rounded-2xl border border-gray-200 p-4 shadow-xs hover:border-emerald-400 hover:shadow-md transition block"
                  >
                    <span className="block text-sm font-black text-gray-900 leading-snug">
                      {p.titleBn}
                    </span>
                    <span className="block text-[11px] text-gray-500 mt-1">
                      {toBnDigits((p.sourceIds || []).length)}টা প্রশ্ন · গ্রুপ পোস্টে{' '}
                      {toBnDigits(p.groupVersionCount)}টা
                    </span>
                    {(p.sourceIds || []).slice(0, 3).some((id: string) => stemById.has(id)) ? (
                      <span className="block mt-2 space-y-1">
                        {(p.sourceIds || [])
                          .slice(0, 3)
                          .map((id: string) => stemById.get(id))
                          .filter(Boolean)
                          .map((stem: string, i: number) => (
                            <span
                              key={i}
                              className="block text-[11px] text-gray-500 leading-snug line-clamp-2"
                            >
                              • {stem}
                            </span>
                          ))}
                      </span>
                    ) : null}
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                      প্যাক খুলুন →
                    </span>
                  </Link>
                ))}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
}
