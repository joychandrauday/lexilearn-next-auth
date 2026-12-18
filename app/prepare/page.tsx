import type { Metadata } from 'next';
import Link from 'next/link';
import { unstable_cache } from 'next/cache';
import { PREPARE_CATEGORIES, getTracksForCategory } from '../../lib/prepare/blueprints';
import { getPrepareTopic, topicDisplayLabel } from '../../lib/prepare/taxonomy';
import { getCategoryStats, getPublishableCount, getDueRevisionCount, getWeakestTopics, getCategoryTopics } from '../../lib/prepare/queries';
import { toBnDigits } from '../../lib/bn-digits';
import { auth } from '../../lib/auth';
import WeakTestButton from '../../components/prepare/WeakTestButton';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema, buildItemListSchema } from '../../lib/seo/schema';
import { buildCanonicalAlternates, buildOgMetadata } from '../../lib/seo/metadata';

export const dynamic = 'force-dynamic';

const getCachedPrepareLandingData = unstable_cache(
  async () => {
    const [totalPublishable, cards] = await Promise.all([
      getPublishableCount().catch(() => 0),
      Promise.all(
        PREPARE_CATEGORIES.map(async (cat) => {
          const [stats, topics] = await Promise.all([
            getCategoryStats(cat.slug).catch(() => ({
              pyCount: 0,
              totalPapers: 0,
              subjectKeys: [],
              mockSetCount: 0,
            })),
            getCategoryTopics(cat.slug).catch(() => []),
          ]);
          return { cat, stats, topicCount: topics.length };
        })
      ),
    ]);
    return { totalPublishable, cards };
  },
  ['prepare-landing-public-stats-v1'],
  { revalidate: 300 }
);

export const metadata: Metadata = {
  title: 'পরীক্ষার প্রস্তুতি — ব্যাংক, বিসিএস, এনটিআরসিএ, প্রাইমারি ও সরকারি চাকরি',
  description:
    'এক জায়গায় সব সরকারি চাকরির প্রস্তুতি: নম্বর বণ্টন, সবচেয়ে বেশি আসা টপিক, বিগত বছরের যাচাই করা প্রশ্ন, টপিক টেস্ট আর আসল পরীক্ষার মতো ফুল মক।',
  alternates: buildCanonicalAlternates('/prepare'),
  openGraph: buildOgMetadata({
    title: 'পরীক্ষার প্রস্তুতি — ব্যাংক, বিসিএস, এনটিআরসিএ, প্রাইমারি ও সরকারি চাকরি',
    description:
      'এক জায়গায় সব সরকারি চাকরির প্রস্তুতি: নম্বর বণ্টন, সবচেয়ে বেশি আসা টপিক, বিগত বছরের যাচাই করা প্রশ্ন ও ফুল মক।',
    path: '/prepare',
    badge: 'প্রস্তুতি হাব',
  }),
};

export default async function PrepareLandingPage() {
  const session = await auth().catch(() => null);
  const email = session?.user?.email || null;

  const [{ totalPublishable, cards }, weakest, dueCount] = await Promise.all([
    getCachedPrepareLandingData(),
    email ? getWeakestTopics(email, 5).catch(() => []) : Promise.resolve([]),
    email ? getDueRevisionCount(email).catch(() => 0) : Promise.resolve(0),
  ]);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 sm:py-12">
      <header className="max-w-2xl">
        <h1 className="m-0 text-2xl sm:text-3xl font-black text-slate-900 leading-snug">
          এক জায়গায় সব পরীক্ষার প্রস্তুতি
        </h1>
        <p className="m-0 mt-2 text-sm sm:text-base text-slate-600 leading-relaxed">
          ক্যাটাগরি বেছে নম্বর বণ্টন দেখো, সবচেয়ে বেশি আসা টপিক থেকে শুরু করো — তারপর টপিক টেস্ট, বিষয়ভিত্তিক সেট আর
          আসল পরীক্ষার মতো ফুল মক। লগইন ছাড়াই পড়া ও টেস্ট দেওয়া যাবে।
        </p>
        {totalPublishable > 0 && (
          <p className="m-0 mt-2 text-xs font-bold text-[#0F766E]">
            প্রস্তুতি মডিউলে মোট {toBnDigits(totalPublishable)}টি প্রকাশযোগ্য প্রশ্ন রয়েছে (বিগত ও মডেল সেটসহ; প্রশ্নব্যাংক পেজে ডুপ্লিকেট বাদে অনন্য প্রশ্নসংখ্যা দেখানো হয়)।
          </p>
        )}
      </header>

      {email && (
        <section className="mt-6 bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-base font-black text-slate-900">তোমার দুর্বল টপিক</h2>
              {dueCount > 0 ? (
                <p className="m-0 mt-1 text-sm text-slate-600">
                  আজকের রিভিশনে {toBnDigits(dueCount)}টা ভুল বাকি আছে —{' '}
                  <Link href="/mistakes" className="font-bold text-[#0F766E] hover:underline">
                    ভুলের খাতা থেকে পড়ো
                  </Link>
                </p>
              ) : (
                <p className="m-0 mt-1 text-sm text-slate-500">আজকের রিভিশন বাকি নেই।</p>
              )}
            </div>
            <WeakTestButton />
          </div>
          {weakest.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-2">
              {weakest.map((w) => (
                <span key={w.topicKey} className="text-xs font-bold px-2.5 py-1.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900">
                  {topicDisplayLabel(getPrepareTopic(w.topicKey), w.topicKey)} · নির্ভুলতা {w.accuracy !== null ? `${toBnDigits(w.accuracy)}%` : 'তথ্য কম'} ({toBnDigits(w.attempts)}টা প্রশ্নে)
                </span>
              ))}
            </div>
          ) : (
            <p className="m-0 mt-2 text-xs text-slate-500">
              কোনো টপিকে ৫টার বেশি চেষ্টা হলে এখানে দুর্বল টপিকগুলো দেখা যাবে।
            </p>
          )}
        </section>
      )}

      <section className="mt-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map(({ cat, stats, topicCount }) => (
          <Link
            key={cat.slug}
            href={`/prepare/${cat.slug}`}
            prefetch={false}
            className="bg-white border border-slate-200 rounded-2xl p-5 hover:border-[#0F766E] hover:shadow-sm transition group"
          >
            <div className="flex items-start justify-between gap-3">
              <h2 className="m-0 text-lg font-black text-slate-900 group-hover:text-[#0F766E]">{cat.labelBn}</h2>
              <span className="text-[11px] font-bold text-slate-600">{cat.labelEn}</span>
            </div>
            <p className="m-0 mt-1 text-xs text-slate-500">
              {toBnDigits(getTracksForCategory(cat.slug).length)}টি ট্র্যাক
            </p>
            <dl className="m-0 mt-4 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <div>
                <dt className="text-[11px] font-bold text-slate-600">বিগত বছরের প্রশ্ন</dt>
                <dd className="m-0 font-black text-slate-900">{toBnDigits(stats.pyCount)}টা</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold text-slate-600">পেপার</dt>
                <dd className="m-0 font-black text-slate-900">{toBnDigits(stats.totalPapers)}টা</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold text-slate-600">টপিক</dt>
                <dd className="m-0 font-black text-slate-900">{toBnDigits(topicCount)}টি</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold text-slate-600">ফুল মক সেট</dt>
                <dd className="m-0 font-black text-slate-900">{toBnDigits(stats.mockSetCount)}টি</dd>
              </div>
            </dl>
            <span className="mt-4 inline-block text-sm font-bold text-[#0F766E]">প্রস্তুতি শুরু করো →</span>
          </Link>
        ))}
      </section>

      <p className="mt-8 text-xs text-slate-600 leading-relaxed max-w-2xl">
        সংখ্যাগুলো প্রশ্নব্যাংক থেকে সরাসরি গণনা করা — যাচাই করা (ক্রস-চেক) প্রশ্ন ছাড়া কোনো সংখ্যাই এখানে আসে না।
        প্রতিটি পরীক্ষার নম্বর বণ্টনের পাশে অফিসিয়াল সূত্র ও শেষ যাচাইয়ের তারিখ দেওয়া আছে।{' '}
        <Link href="/papers" className="font-bold text-[#0F766E] hover:underline">
          বিগত বছরের প্রশ্নপত্র তালিকা দেখুন →
        </Link>
      </p>

      <JsonLd
        data={[
          buildBreadcrumbSchema([
            { name: 'হোম', url: '/' },
            { name: 'পরীক্ষার প্রস্তুতি', url: '/prepare' },
          ]),
          buildItemListSchema({
            name: 'পরীক্ষার প্রস্তুতি বিভাগসমূহ',
            url: '/prepare',
            items: cards.map(({ cat }) => ({
              name: `${cat.labelBn} (${cat.labelEn})`,
              url: `/prepare/${cat.slug}`,
            })),
          }),
        ]}
      />
    </div>
  );
}
