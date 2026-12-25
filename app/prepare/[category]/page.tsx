import type { Metadata } from 'next';
import Link from 'next/link';
import { unstable_cache } from 'next/cache';
import { notFound } from 'next/navigation';
import {
  getCategory,
  getTracksForCategory,
  getTrack,
  getDefaultTrackSlug,
  formatLastCheckedBn,
  formatNegativeBn,
  sourceSubjectKeys,
} from '../../../lib/prepare/blueprints';
import { getBlueprintForTrack, getCategoryStats } from '../../../lib/prepare/queries';
import { connectDb } from '../../../lib/db';
import QuestionBankItem from '../../../lib/models/QuestionBank';
import Circular from '../../../lib/models/Circular';
import TopicNote from '../../../lib/models/TopicNote';
import Daily10Strip from '../../../components/Daily10/Daily10Strip';
import WinnerNextSteps from '../../../components/seo/WinnerNextSteps';
import { publishableFilter } from '../../../lib/prepare/queries';
import { bankCategoryForPrepareSlug, getPrepareSubject, getTopicsForSubject } from '../../../lib/prepare/taxonomy';
import { subjectKeyForCanonical } from '../../../lib/prepare/taxonomy';
import { toBnDigits } from '../../../lib/bn-digits';
import { subjectSlug } from '../../../lib/prepare/test-sets';
import { dhakaDateLabelFromStr, todayDhaka } from '../../../lib/date-dhaka';
import JsonLd from '../../../components/seo/JsonLd';
import { buildBreadcrumbSchema, buildFaqSchema } from '../../../lib/seo/schema';
import { buildCanonicalAlternates, buildOgMetadata } from '../../../lib/seo/metadata';

export const dynamic = 'force-dynamic';

const VIRTUAL_EXAM_ALIAS: Record<string, { baseCategory: string; defaultTrack: string; titleBn: string; keywordDesc: string }> = {
  'bb-ad': {
    baseCategory: 'bank',
    defaultTrack: 'bb-ad',
    titleBn: 'বাংলাদেশ ব্যাংক সহকারী পরিচালক (BB AD)',
    keywordDesc: 'Bangladesh Bank AD (BB AD) syllabus, marks distribution, previous year questions, topic tests, and full mock test.',
  },
  'combined-bank': {
    baseCategory: 'bank',
    defaultTrack: 'combined-senior-officer',
    titleBn: 'সমন্বিত ৮ ব্যাংক (Combined Bank)',
    keywordDesc: 'Combined Bank (সমন্বিত ৮ ব্যাংক সিনিয়র অফিসার, অফিসার ও ক্যাশ) syllabus, marks distribution, PY questions, and mock test.',
  },
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category: rawCategory } = await params;
  const alias = VIRTUAL_EXAM_ALIAS[rawCategory];
  const category = alias ? alias.baseCategory : rawCategory;
  const cat = getCategory(category);
  if (!cat) return { title: 'প্রস্তুতি' };
  const label = alias ? alias.titleBn : cat.labelBn;
  const title = `${label} সিলেবাস, নম্বর বণ্টন, বিগত প্রশ্ন ও মক টেস্ট`;
  const description = `${label} পরীক্ষার পূর্ণাঙ্গ সিলেবাস, নম্বর বণ্টন, সবচেয়ে বেশি আসা টপিক, বিগত বছরের যাচাই করা প্রশ্ন আর ফুল মক টেস্ট — এক জায়গায়।`;
  return {
    title,
    description,
    alternates: buildCanonicalAlternates(`/prepare/${rawCategory}`),
    openGraph: buildOgMetadata({
      title,
      description,
      path: `/prepare/${rawCategory}`,
      badge: label,
    }),
  };
}

const CIRCULAR_CATEGORY: Record<string, string> = {
  bcs: 'bcs',
  bank: 'bank',
  ntrca: 'ntrca',
  primary: 'primary',
  govt: 'other',
};

const getCachedCategoryExtras = unstable_cache(
  async (category: string) => {
    await connectDb();
    const bankCat = bankCategoryForPrepareSlug(category);
    const [agg, circulars, noteDocs] = await Promise.all([
      QuestionBankItem.aggregate([
        { $match: publishableFilter(bankCat ? { category: bankCat } : {}) },
        { $group: { _id: '$subjectCanonical', n: { $sum: 1 } } },
      ]).catch(() => []),
      Circular.find({
        category: CIRCULAR_CATEGORY[category] || 'other',
        status: 'open',
        sourceUrl: { $exists: true, $ne: '' },
      })
        .sort({ deadline: 1 })
        .limit(3)
        .lean()
        .catch(() => []),
      TopicNote.find({
        status: 'published',
        $or: [{ categorySlug: category }, { categorySlug: null }],
      })
        .select('topicKey titleBn categorySlug')
        .limit(40)
        .lean()
        .catch(() => []),
    ]);

    return {
      agg: (agg as any[]).map((a) => ({ _id: a._id, n: a.n })),
      circulars: (circulars as any[]).map((c) => ({
        ...c,
        _id: String(c._id),
        deadline: c.deadline ? new Date(c.deadline).toISOString() : null,
      })),
      noteDocs: (noteDocs as any[]).map((n) => ({
        topicKey: n.topicKey,
        titleBn: n.titleBn,
        categorySlug: n.categorySlug,
      })),
    };
  },
  ['prepare-category-extras-v1'],
  { revalidate: 300 }
);

export default async function CategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ track?: string }>;
}) {
  const { category: rawCategory } = await params;
  const alias = VIRTUAL_EXAM_ALIAS[rawCategory];
  const category = alias ? alias.baseCategory : rawCategory;
  const cat = getCategory(category);
  if (!cat) notFound();

  const { track: trackParam } = await searchParams;
  const tracks = getTracksForCategory(category);
  const selectedTrackSlug =
    trackParam && getTrack(trackParam)?.categorySlug === category
      ? trackParam
      : alias?.defaultTrack || getDefaultTrackSlug(category) || tracks[0]?.slug;

  const [{ blueprint }, stats, extras] = await Promise.all([
    selectedTrackSlug
      ? getBlueprintForTrack(selectedTrackSlug).catch(() => ({ blueprint: null, fromDb: false }))
      : Promise.resolve({ blueprint: null }),
    getCategoryStats(category).catch(() => ({ pyCount: 0, totalPapers: 0, subjectKeys: [], mockSetCount: 0 })),
    getCachedCategoryExtras(category).catch(() => ({ agg: [], circulars: [], noteDocs: [] })),
  ]);

  // PY counts per canonical subject (one aggregate).
  const pyBySubject = new Map<string, number>();
  for (const a of extras.agg as any[]) {
    const sk = subjectKeyForCanonical(a._id);
    if (sk) pyBySubject.set(sk, (pyBySubject.get(sk) || 0) + a.n);
  }

  // Circular / deadline strip (verified, source-linked records only).
  const circulars: any[] = extras.circulars;

  const sections = blueprint?.subjects || [];

  // Real published notes for this category's topics
  const allSubjectKeys = new Set(sections.flatMap((s) => sourceSubjectKeys(s)));
  const topicToSubject = new Map<string, string>();
  for (const s of sections) {
    for (const sk of sourceSubjectKeys(s)) {
      for (const t of getTopicsForSubject(sk)) {
        if (!topicToSubject.has(t.key)) {
          topicToSubject.set(t.key, s.subjectKey);
        }
      }
    }
  }
  let categoryNotes: Array<{ topicKey: string; titleBn: string; subjectKey: string }> = [];
  const seenTopic = new Set<string>();
  for (const n of extras.noteDocs as any[]) {
    const sk = topicToSubject.get(n.topicKey);
    if (!sk && n.categorySlug !== category) continue;
    if (seenTopic.has(n.topicKey)) continue;
    seenTopic.add(n.topicKey);
    categoryNotes.push({
      topicKey: n.topicKey,
      titleBn: n.titleBn || n.topicKey,
      subjectKey: sk || sections[0]?.subjectKey || Array.from(allSubjectKeys)[0] || 'english',
    });
  }
  categoryNotes = categoryNotes.slice(0, 12);

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 sm:py-10">
      <nav className="text-xs font-bold text-slate-400" aria-label="ব্রেডক্রাম্ব">
        <Link href="/prepare" className="hover:text-[#0F766E]">প্রস্তুতি</Link>
        <span className="mx-1.5">›</span>
        <span className="text-slate-700">{alias ? alias.titleBn : cat.labelBn}</span>
      </nav>

      <header className="mt-3 max-w-2xl">
        <h1 className="m-0 text-2xl sm:text-3xl font-black text-slate-900">
          {alias ? alias.titleBn : cat.labelBn} প্রস্তুতি
        </h1>
        <p className="m-0 mt-2 text-sm text-slate-600 leading-relaxed">
          বিগত বছরের {toBnDigits(stats.pyCount)}টি প্রশ্ন ({toBnDigits(stats.totalPapers)}টি পেপার) থেকে
          সাজানো এই প্রস্তুতি: কোন টপিক থেকে কত প্রশ্ন আসে, তারপর নোট, টেস্ট আর ফুল মক।
        </p>
      </header>

      <Daily10Strip className="mt-5" />

      {circulars.length > 0 && (
        <section className="mt-5 bg-[#C5A880]/15 border border-[#C5A880]/50 rounded-2xl px-4 py-3">
          <h2 className="m-0 text-sm font-black text-slate-900">সার্কুলার ও শেষ তারিখ</h2>
          <ul className="m-0 mt-1.5 p-0 list-none space-y-1">
            {circulars.map((c: any) => (
              <li key={String(c._id)} className="text-sm text-slate-700">
                <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-[#0F766E] hover:underline">
                  {c.titleBn}
                </a>
                {c.deadline && (
                  <span className="text-slate-500">
                    {' '}· আবেদনের শেষ তারিখ {toBnDigits(dhakaDateLabelFromStr(new Date(c.deadline).toISOString().slice(0, 10)))}
                  </span>
                )}
              </li>
            ))}
          </ul>
          <p className="m-0 mt-1 text-[11px] text-slate-400">তারিখগুলো অফিসিয়াল সূত্র থেকে যাচাই করা (শেষ যাচাইসহ সার্কুলার তালিকায়)।</p>
        </section>
      )}

      {tracks.length > 1 && (
        <div className="mt-6 flex flex-wrap gap-2" role="tablist" aria-label="ট্র্যাক বাছাই">
          {tracks.map((t) => (
            <Link
              key={t.slug}
              href={`/prepare/${category}?track=${t.slug}`}
              className={`text-sm font-bold px-4 py-2 rounded-xl border transition ${
                t.slug === selectedTrackSlug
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
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="m-0 text-base font-black text-slate-900">
                নম্বর বণ্টন — {getTrack(blueprint.trackSlug)?.labelBn}
              </h2>
              <p className="m-0 mt-1 text-xs text-slate-500">
                মোট {toBnDigits(blueprint.totalMarks)} নম্বর · {toBnDigits(blueprint.totalQuestions)}টা প্রশ্ন · সময়{' '}
                {toBnDigits(blueprint.durationMinutes)} মিনিট · ভুল উত্তরে −{toBnDigits(String(blueprint.negativeMark))} নম্বর
                {blueprint.passMark ? ` · পাস নম্বর ${toBnDigits(blueprint.passMark)}` : ''}
              </p>
            </div>
            <Link
              href={`/prepare/${category}/mock?track=${blueprint.trackSlug}`}
              className="rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold px-4 py-2.5"
            >
              ফুল মক টেস্ট দিন
            </Link>
          </div>

          <div className="mt-5 space-y-2.5">
            {sections.map((s) => {
              const pct = Math.max(3, Math.round((s.marks / blueprint.totalMarks) * 100));
              const py = sourceSubjectKeys(s).reduce((sum, k) => sum + (pyBySubject.get(k) || 0), 0);
              return (
                <div key={s.subjectKey} className="flex items-center gap-3">
                  <div className="w-40 sm:w-52 shrink-0">
                    <Link
                      href={`/prepare/${category}/${s.subjectKey}?track=${blueprint.trackSlug}`}
                      className="text-sm font-bold text-slate-800 hover:text-[#0F766E]"
                    >
                      {s.labelBn}
                    </Link>
                    <div className="text-[11px] text-slate-400">
                      {toBnDigits(py)}টা বিগত প্রশ্ন · {toBnDigits(s.questionCount)}টা আসবে
                    </div>
                  </div>
                  <div className="flex-1 h-4 bg-slate-100 rounded-md overflow-hidden">
                    <div className="h-full bg-[#0F766E]" style={{ width: `${pct}%` }} />
                  </div>
                  <div className="w-20 shrink-0 text-right text-sm font-black text-slate-900">
                    {toBnDigits(s.marks)} <span className="text-[11px] font-bold text-slate-400">নম্বর</span>
                  </div>
                </div>
              );
            })}
          </div>

          <p className="m-0 mt-5 text-[11px] text-slate-400 leading-relaxed">
            সূত্র:{' '}
            <a href={blueprint.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-[#0F766E] hover:underline">
              {blueprint.sourceName}
            </a>{' '}
            · {formatLastCheckedBn(blueprint.lastCheckedAt)} · ব্লুপ্রিন্ট সংস্করণ {toBnDigits(blueprint.version)}
          </p>
          {blueprint.sourceNoteBn && <p className="m-0 mt-1 text-[11px] text-slate-400 leading-relaxed">{blueprint.sourceNoteBn}</p>}
        </section>
      ) : (
        <section className="mt-6 bg-white border border-slate-200 rounded-2xl p-6">
          <p className="m-0 font-bold text-slate-800">এই ট্র্যাকের ব্লুপ্রিন্ট এখনো প্রকাশ করা হয়নি</p>
          <p className="m-0 mt-1 text-sm text-slate-500">অফিসিয়াল সূত্রসহ ব্লুপ্রিন্ট যোগ হলে নম্বর বণ্টন এখানে দেখা যাবে।</p>
        </section>
      )}

      <section className="mt-6 grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {sections.map((s) => {
          const subjectKeys = sourceSubjectKeys(s);
          const topicTotal = subjectKeys.reduce((sum, k) => sum + getTopicsForSubject(k).length, 0);
          const py = subjectKeys.reduce((sum, k) => sum + (pyBySubject.get(k) || 0), 0);
          const subjLabel = getPrepareSubject(s.subjectKey)?.labelBn;
          return (
            <article key={s.subjectKey} className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col">
              <h3 className="m-0 text-base font-black text-slate-900">{s.labelBn}</h3>
              {subjLabel && subjLabel !== s.labelBn && <p className="m-0 mt-0.5 text-[11px] text-slate-400">{subjLabel}</p>}
              <p className="m-0 mt-2 text-sm text-slate-600">
                {toBnDigits(s.marks)} নম্বর · {toBnDigits(s.questionCount)}টা প্রশ্ন · {toBnDigits(topicTotal)}টি টপিক ·{' '}
                {toBnDigits(py)}টা বিগত প্রশ্ন
              </p>
              <div className="mt-4 flex flex-wrap gap-2 mt-auto pt-2">
                <Link
                  href={`/prepare/${category}/${s.subjectKey}?track=${blueprint?.trackSlug}`}
                  className="text-xs font-bold px-3 py-2 rounded-xl bg-[#0F766E]/10 text-[#0F766E] border border-[#0F766E]/25 hover:bg-[#0F766E]/20"
                >
                  টপিকগুলো দেখুন
                </Link>
                {blueprint && (
                  <Link
                    href={`/tests/${subjectSlug(blueprint.trackSlug, s.subjectKey, 1)}`}
                    className="text-xs font-bold px-3 py-2 rounded-xl border border-slate-300 text-slate-700 hover:border-[#0F766E]"
                  >
                    বিষয় সেট ১ দিন
                  </Link>
                )}
              </div>
            </article>
          );
        })}
      </section>

      {categoryNotes.length > 0 && (
        <section id="notes" className="mt-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h2 className="m-0 text-base font-black text-slate-900">
              বিষয়ভিত্তিক সংক্ষিপ্ত নোট ({toBnDigits(categoryNotes.length)}টি)
            </h2>
            <Link
              href={`/prepare/${category}/mock${blueprint?.trackSlug ? `?track=${blueprint.trackSlug}` : ''}`}
              className="text-xs font-bold text-[#0F766E] hover:underline"
            >
              সব শেষে মক টেস্ট দিন →
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {categoryNotes.map((n) => (
              <Link
                key={n.topicKey}
                href={`/prepare/${category}/${n.subjectKey}?topic=${encodeURIComponent(n.topicKey)}`}
                className="rounded-xl border border-slate-200 bg-slate-50/70 hover:border-[#0F766E] hover:bg-emerald-50/30 px-3.5 py-2.5 text-xs font-bold text-slate-800 no-underline transition-colors flex items-center justify-between gap-2"
              >
                <span className="truncate">{n.titleBn}</span>
                <span className="text-[#0F766E] shrink-0">→</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {(category === 'bank' || category === 'bcs') && (
        <section className="mt-6 bg-white border border-[#C5A880]/60 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="m-0 text-base font-black text-slate-900">লিখিত পরীক্ষার প্রস্তুতি</h2>
            <p className="m-0 mt-1 text-sm text-slate-600">
              {category === 'bank'
                ? 'ফোকাস রাইটিং, অনুবাদ ও যুক্তিভিত্তিক লেখার অনুশীলন — ব্যাংক লিখিত ট্র্যাক।'
                : 'লিখিত পরীক্ষার কাঠামো ও লেখার অনুশীলনের রিসোর্স — বিসিএস লিখিত ট্র্যাক।'}
            </p>
          </div>
          <Link
            href={`/prepare/${category}/written`}
            className="rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold px-4 py-2.5"
          >
            লিখিত ট্র্যাকে যান
          </Link>
        </section>
      )}

      <p className="mt-6 text-xs text-slate-400">
        আজকের তারিখ (ঢাকা): {toBnDigits(todayDhaka())}। নম্বর বণ্টন বদলালে নতুন সংস্করণ যোগ করা হবে — পুরনো সংস্করণ মুছে ফেলা হয় না।
      </p>

      <WinnerNextSteps
        title={`${alias ? alias.titleBn : cat.labelBn} — পরবর্তী ধাপ`}
        primaryCta={{
          label: 'ফুল মক টেস্ট দিন',
          href: `/prepare/${category}/mock${blueprint?.trackSlug ? `?track=${blueprint.trackSlug}` : ''}`,
        }}
        secondaryCta={{
          label: 'চলমান সার্কুলার দেখুন',
          href: `/circulars?category=${CIRCULAR_CATEGORY[category] || 'other'}`,
        }}
        relatedTopics={[
          {
            label: 'সার্কুলার ও শেষ তারিখ',
            desc: 'চলমান নিয়োগ বিজ্ঞপ্তি ও আবেদনের শেষ তারিখ দেখুন।',
            href: `/circulars?category=${CIRCULAR_CATEGORY[category] || 'other'}`,
          },
          {
            label: 'সিলেবাস ও সংক্ষিপ্ত নোট',
            desc: 'বিষয়ভিত্তিক গুরুত্বপূর্ণ টপিক ও নোট রিভিশন করুন।',
            href: `/prepare/${rawCategory}#notes`,
          },
          {
            label: category === 'bank' ? 'ফোকাস রাইটিং স্টুডিও' : 'বিগত বছরের প্রশ্নপত্র',
            desc:
              category === 'bank'
                ? 'ব্যাংক লিখিত ও ফোকাস রাইটিংয়ের টপিক অনুশীলন করুন।'
                : 'আসল পরীক্ষার প্রশ্নপত্র ধরে অনুশীলন করুন।',
            href: category === 'bank' ? '/focus-writing' : '/papers',
          },
        ]}
      />

      <section className="mt-8 bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
        <h2 className="m-0 text-base font-black text-slate-900">
          {alias ? alias.titleBn : cat.labelBn} প্রস্তুতি — সাধারণ জিজ্ঞাসা (FAQ)
        </h2>
        <div className="space-y-2.5 text-xs sm:text-sm text-slate-700">
          <div>
            <h3 className="m-0 text-sm font-bold text-[#0F766E]">
              {alias ? alias.titleBn : cat.labelBn} পরীক্ষার নম্বর বণ্টন কোথা থেকে নেওয়া হয়েছে?
            </h3>
            <p className="m-0 mt-0.5">
              সংশ্লিষ্ট নিয়োগকারী প্রতিষ্ঠানের অফিশিয়াল বিজ্ঞপ্তি ও সিলেবাস থেকে নম্বর বণ্টন সংগ্রহ করা হয়েছে এবং শেষ যাচাইয়ের তারিখ প্রতিটি ব্লুপ্রিন্টে উল্লেখ রয়েছে।
            </p>
          </div>
          <div>
            <h3 className="m-0 text-sm font-bold text-[#0F766E]">
              বিগত বছরের প্রশ্নপত্র ও ফুল মক টেস্ট কীভাবে পাওয়া যাবে?
            </h3>
            <p className="m-0 mt-0.5">
              <Link href={`/prepare/${rawCategory}/mock`} className="font-bold text-[#0F766E] hover:underline">
                মক টেস্ট পেজ
              </Link>{' '}
              থেকে আসল পরীক্ষার সময়ে মডেল টেস্ট দিতে পারবেন এবং{' '}
              <Link href="/papers" className="font-bold text-[#0F766E] hover:underline">
                বিগত বছরের প্রশ্নপত্র
              </Link>{' '}
              পেজে সালভিত্তিক প্রশ্ন পাবেন।
            </p>
          </div>
        </div>
      </section>

      <JsonLd
        data={[
          buildBreadcrumbSchema([
            { name: 'হোম', url: '/' },
            { name: 'প্রস্তুতি', url: '/prepare' },
            { name: alias ? alias.titleBn : cat.labelBn, url: `/prepare/${rawCategory}` },
          ]),
          buildFaqSchema([
            {
              question: `${alias ? alias.titleBn : cat.labelBn} পরীক্ষার নম্বর বণ্টন কোথা থেকে নেওয়া হয়েছে?`,
              answer: 'সংশ্লিষ্ট নিয়োগকারী প্রতিষ্ঠানের অফিশিয়াল বিজ্ঞপ্তি ও সিলেবাস থেকে নম্বর বণ্টন সংগ্রহ করা হয়েছে।',
            },
            {
              question: `${alias ? alias.titleBn : cat.labelBn} মক টেস্ট ও বিগত প্রশ্ন কীভাবে অনুশীলন করব?`,
              answer: 'প্রস্তুতি হাব থেকে বিষয়ভিত্তিক টপিক, বিগত বছরের প্রশ্নপত্র এবং সময়নির্ধারিত ফুল মক টেস্ট অনুশীলন করা যাবে।',
            },
          ]),
        ]}
      />
    </div>
  );
}
