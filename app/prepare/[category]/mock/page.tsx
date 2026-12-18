import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getCategory, getTracksForCategory, getTrack, formatLastCheckedBn } from '../../../../lib/prepare/blueprints';
import { getBlueprintForTrack, getRecentTestAttempts, getMockLeaderboard } from '../../../../lib/prepare/queries';
import { mockSlug } from '../../../../lib/prepare/test-sets';
import { weeklyMockSetNumber } from '../../../../lib/prepare/weekly';
import { todayDhaka } from '../../../../lib/date-dhaka';
import { toBnDigits } from '../../../../lib/bn-digits';
import { auth } from '../../../../lib/auth';
import WeakTestButton from '../../../../components/prepare/WeakTestButton';
import JsonLd from '../../../../components/seo/JsonLd';
import { buildBreadcrumbSchema, buildFaqSchema } from '../../../../lib/seo/schema';
import { buildCanonicalAlternates, buildOgMetadata } from '../../../../lib/seo/metadata';

export const dynamic = 'force-dynamic';

const MOCK_CATEGORY_ALIAS: Record<string, { baseCategory: string; defaultTrack: string; titleBn: string }> = {
  'bb-ad': {
    baseCategory: 'bank',
    defaultTrack: 'bb-ad',
    titleBn: 'বাংলাদেশ ব্যাংক সহকারী পরিচালক (BB AD)',
  },
  'combined-bank': {
    baseCategory: 'bank',
    defaultTrack: 'combined-senior-officer',
    titleBn: 'সমন্বিত ৮ ব্যাংক',
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category: rawCategory } = await params;
  const alias = MOCK_CATEGORY_ALIAS[rawCategory];
  const category = alias ? alias.baseCategory : rawCategory;
  const cat = getCategory(category);
  const label = alias ? alias.titleBn : cat?.labelBn;
  const title = label ? `${label} ফুল মক টেস্ট — আসল পরীক্ষার মতো` : 'ফুল মক টেস্ট';
  const description = 'আসল পরীক্ষার হুবহু নম্বর বণ্টন, সময় ও নেগেটিভ মার্কিংসহ ফুল মক টেস্ট। সেট ১, ২, ৩ — সবার জন্য একই সেট।';
  return {
    title,
    description,
    alternates: buildCanonicalAlternates(`/prepare/${rawCategory}/mock`),
    openGraph: buildOgMetadata({
      title,
      description,
      path: `/prepare/${rawCategory}/mock`,
      badge: label || 'ফুল মক টেস্ট',
    }),
  };
}

export default async function MockPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ track?: string }>;
}) {
  const { category: rawCategory } = await params;
  const alias = MOCK_CATEGORY_ALIAS[rawCategory];
  const category = alias ? alias.baseCategory : rawCategory;
  const cat = getCategory(category);
  if (!cat) notFound();

  const { track: trackParam } = await searchParams;
  const tracks = getTracksForCategory(category);
  const selected =
    trackParam && getTrack(trackParam)?.categorySlug === category
      ? trackParam
      : alias?.defaultTrack || tracks[0]?.slug;
  const { blueprint } = selected
    ? await getBlueprintForTrack(selected).catch(() => ({ blueprint: null }))
    : { blueprint: null };

  const session = await auth().catch(() => null);
  const email = session?.user?.email || null;
  const recent = email
    ? ((await getRecentTestAttempts(email, null, 30).catch(() => [])) as any[]).filter((a) => a.level === 'mock')
    : [];
  const leaderboard = blueprint
    ? await getMockLeaderboard(mockSlug(blueprint.trackSlug, 1), 10).catch(() => [])
    : [];

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 sm:py-10">
      <nav className="text-xs font-bold text-slate-400" aria-label="ব্রেডক্রাম্ব">
        <Link href="/prepare" className="hover:text-[#0F766E]">প্রস্তুতি</Link>
        <span className="mx-1.5">›</span>
        <Link href={`/prepare/${category}`} className="hover:text-[#0F766E]">{cat.labelBn}</Link>
        <span className="mx-1.5">›</span>
        <span className="text-slate-700">ফুল মক টেস্ট</span>
      </nav>

      <header className="mt-3">
        <h1 className="m-0 text-2xl font-black text-slate-900">{cat.labelBn} — ফুল মক টেস্ট</h1>
        <p className="m-0 mt-2 text-sm text-slate-600 leading-relaxed max-w-2xl">
          আসল পরীক্ষার মতোই: একই নম্বর বণ্টন, একই সময়, একই নেগেটিভ মার্কিং। সময় শেষ হলেও টেস্ট বন্ধ হবে না —
          অতিরিক্ত সময় গোনা হবে (চাইলে শুরুতে কঠোর মোড চালু করতে পারো)।
        </p>
      </header>

      {tracks.length > 1 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {tracks.map((t) => (
            <Link
              key={t.slug}
              href={`/prepare/${category}/mock?track=${t.slug}`}
              className={`text-sm font-bold px-4 py-2 rounded-xl border transition ${
                t.slug === selected
                  ? 'bg-[#0F766E] text-white border-[#0F766E]'
                  : 'bg-white text-slate-700 border-slate-200 hover:border-[#0F766E]'
              }`}
            >
              {t.labelBn}
            </Link>
          ))}
        </div>
      )}

      {blueprint ? (
        <section className="mt-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <h2 className="m-0 text-base font-black text-slate-900">{getTrack(blueprint.trackSlug)?.labelBn}</h2>
          <p className="m-0 mt-1 text-xs text-slate-500">
            {toBnDigits(blueprint.totalQuestions)}টা প্রশ্ন · {toBnDigits(blueprint.totalMarks)} নম্বর ·{' '}
            {toBnDigits(blueprint.durationMinutes)} মিনিট · প্রতি ভুলে −{toBnDigits(String(blueprint.negativeMark))} নম্বর
            {blueprint.passMark ? ` · পাস ${toBnDigits(blueprint.passMark)}` : ''} · সূত্র:{' '}
            <a href={blueprint.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-[#0F766E] hover:underline">
              {blueprint.sourceName}
            </a>{' '}
            ({formatLastCheckedBn(blueprint.lastCheckedAt)})
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {[1, 2, 3].map((n) => (
              <Link
                key={n}
                href={`/tests/${mockSlug(blueprint.trackSlug, n)}`}
                className="rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-black px-5 py-2.5"
              >
                মক সেট {toBnDigits(n)} দাও
              </Link>
            ))}
          </div>
          <p className="m-0 mt-3 text-[11px] text-slate-400 leading-relaxed">
            প্রতিটি সেট সবার জন্য একই প্রশ্নে তৈরি হয়। কোনো বিষয়ে প্রশ্নের ঘাটতি থাকলে সেটটি ছোট হতে পারে — টেস্টের শুরুতেই
            আসল প্রশ্নসংখ্যা দেখানো হবে।
          </p>
        </section>
      ) : (
        <section className="mt-6 bg-white border border-slate-200 rounded-2xl p-6">
          <p className="m-0 font-bold text-slate-800">এই ট্র্যাকের মক টেস্ট এখনো তৈরি করা যায়নি</p>
          <p className="m-0 mt-1 text-sm text-slate-500">ব্লুপ্রিন্ট ও প্রকাশযোগ্য প্রশ্ন যুক্ত হলে এখানে সেটগুলো আসবে।</p>
        </section>
      )}

      {blueprint && (
        <section className="mt-6 bg-[#C5A880]/15 border border-[#C5A880]/50 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-base font-black text-slate-900">এই সপ্তাহের মক — সেট {toBnDigits(weeklyMockSetNumber(todayDhaka()))}</h2>
            <p className="m-0 mt-1 text-sm text-slate-600">
              প্রতি সপ্তাহে (ঢাকার সময় অনুযায়ী) একটি সেট বদলে আসে। এই সপ্তাহের সেটটা দিয়ে শুরু করো।
            </p>
          </div>
          <Link
            href={`/tests/${mockSlug(blueprint.trackSlug, weeklyMockSetNumber(todayDhaka()))}`}
            className="rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-black px-5 py-2.5"
          >
            এই সপ্তাহের মক দাও
          </Link>
        </section>
      )}

      {blueprint && leaderboard.length > 0 && (
        <section className="mt-6 bg-white border border-slate-200 rounded-2xl p-5">
          <h2 className="m-0 text-base font-black text-slate-900">মক সেট ১ — লিডারবোর্ড (সেরা ১০)</h2>
          <p className="m-0 mt-1 text-xs text-slate-500">শুধু যারা নিজের নাম দেখাতে চেয়েছে, তারাই এখানে আছেন।</p>
          <ol className="m-0 mt-3 p-0 list-none space-y-1.5">
            {leaderboard.map((e, i) => (
              <li key={`${e.displayName}-${i}`} className="flex items-center justify-between gap-3 text-sm border-b border-slate-100 pb-1.5 last:border-0">
                <span className="font-bold text-slate-800">
                  <span className="text-slate-400 font-black mr-2">{toBnDigits(i + 1)}.</span>
                  {e.displayName}
                </span>
                <span className="text-slate-600 text-xs sm:text-sm">
                  নেট স্কোর <strong className="text-slate-900">{toBnDigits(e.netScore)}</strong> · সঠিক {toBnDigits(e.correct)} · ভুল {toBnDigits(e.wrong)}
                </span>
              </li>
            ))}
          </ol>
        </section>
      )}

      {email && (
        <section className="mt-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="m-0 text-base font-black text-slate-900">আগের মক ফলাফল</h2>
            <WeakTestButton />
          </div>
          {recent.length ? (
            <div className="mt-3 bg-white border border-slate-200 rounded-2xl divide-y divide-slate-100">
              {recent.map((a: any) => (
                <div key={String(a._id)} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                  <span className="font-bold text-slate-800">{a.setSlug}</span>
                  <span className="text-slate-600">
                    নেট স্কোর <strong className="text-slate-900">{toBnDigits(a.netScore)}</strong> · সঠিক {toBnDigits(a.correct)} · ভুল{' '}
                    {toBnDigits(a.wrong)} · খালি {toBnDigits(a.blank)}
                    {a.overtimeSeconds > 0 && <span className="text-rose-600 font-bold"> · অতিরিক্ত {toBnDigits(Math.floor(a.overtimeSeconds / 60))} মিনিট</span>}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="m-0 mt-2 text-sm text-slate-500">এখনো কোনো মক টেস্ট দেওয়া হয়নি — সেট ১ থেকে শুরু করো।</p>
          )}
        </section>
      )}

      <section className="mt-8 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h2 className="m-0 text-base font-black text-slate-900">
          {alias ? alias.titleBn : cat.labelBn} ফুল মক টেস্ট — সাধারণ জিজ্ঞাসা
        </h2>
        <div className="space-y-2 text-xs sm:text-sm text-slate-700">
          <p className="m-0">
            <strong>নম্বর বণ্টন ও নেগেটিভ মার্কিং:</strong> আসল পরীক্ষার সর্বশেষ বিজ্ঞপ্তি অনুযায়ী প্রতিটি সেট তৈরি করা হয়েছে।
          </p>
          <p className="m-0">
            আরও অনুশীলনের জন্য দেখুন:{' '}
            <Link href={`/prepare/${rawCategory}`} className="font-bold text-[#0F766E] hover:underline">
              {alias ? alias.titleBn : cat.labelBn} সিলেবাস
            </Link>{' '}
            ·{' '}
            <Link href="/papers" className="font-bold text-[#0F766E] hover:underline">
              বিগত বছরের প্রশ্নপত্র
            </Link>
          </p>
        </div>
      </section>

      <JsonLd
        data={[
          buildBreadcrumbSchema([
            { name: 'হোম', url: '/' },
            { name: 'প্রস্তুতি', url: '/prepare' },
            { name: alias ? alias.titleBn : cat.labelBn, url: `/prepare/${rawCategory}` },
            { name: 'ফুল মক টেস্ট', url: `/prepare/${rawCategory}/mock` },
          ]),
          buildFaqSchema([
            {
              question: `${alias ? alias.titleBn : cat.labelBn} ফুল মক টেস্ট কীভাবে কাজ করে?`,
              answer: 'আসল পরীক্ষার নম্বর বণ্টন, সময় ও নেগেটিভ মার্কিং মেনে প্রতিটি মক সেট তৈরি করা হয়েছে। লগইন ছাড়াই পরীক্ষা দেওয়া যায়।',
            },
            {
              question: 'সময় শেষ হলে কি মক টেস্ট বন্ধ হয়ে যায়?',
              answer: 'ডিফল্ট মোডে সময় শেষ হলেও পরীক্ষা দেওয়া যায় এবং অতিরিক্ত সময় আলাদা করে দেখানো হয়। চাইলে কঠোর টাইমার মোডও চালু করা যায়।',
            },
          ]),
        ]}
      />
    </div>
  );
}
