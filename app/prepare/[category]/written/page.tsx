import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connectDb } from '../../../../lib/db';
import FocusTopic from '../../../../lib/models/FocusTopic';
import { getCategory, formatLastCheckedBn } from '../../../../lib/prepare/blueprints';
import { getBlueprintForTrack } from '../../../../lib/prepare/queries';
import { toBnDigits } from '../../../../lib/bn-digits';
import { buildCanonicalAlternates } from '../../../../lib/seo/metadata';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string }>;
}): Promise<Metadata> {
  const { category } = await params;
  const cat = getCategory(category);
  return {
    title: cat ? `${cat.labelBn} লিখিত পরীক্ষার প্রস্তুতি` : 'লিখিত প্রস্তুতি',
    description: cat
      ? `${cat.labelBn} লিখিত পরীক্ষার লেখার অনুশীলন: ফোকাস রাইটিং টপিক, অনুবাদ স্টুডিও এবং যুক্তিভিত্তিক লেখার গাইড।`
      : 'লিখিত পরীক্ষার লেখার অনুশীলন: ফোকাস রাইটিং টপিক, অনুবাদ স্টুডিও এবং যুক্তিভিত্তিক লেখার গাইড।',
    alternates: buildCanonicalAlternates(`/prepare/${category}/written`),
  };
}

const RESOURCES = [
  {
    title: 'ফোকাস রাইটিং',
    desc: 'বিষয়ভিত্তিক লেখার টপিক ব্যাংক — গঠন, তথ্যনির্দেশক ও সিদ্ধান্তসহ পূর্ণাঙ্গ অনুশীলন।',
    href: '/focus-writing',
    cta: 'ফোকাস রাইটিং খুলো',
  },
  {
    title: 'অনুবাদ স্টুডিও',
    desc: 'বাংলা↔ইংরেজি অনুবাদ অনুশীলন — লিখিত পরীক্ষার অনুবাদ অংশের জন্য।',
    href: '/translation',
    cta: 'অনুবাদ অনুশীলন করো',
  },
];

export default async function WrittenHubPage({
  params,
}: {
  params: Promise<{ category: string }>;
}) {
  const { category } = await params;
  const cat = getCategory(category);
  if (!cat || (category !== 'bank' && category !== 'bcs')) notFound();

  let focusCount = 0;
  try {
    await connectDb();
    focusCount = await FocusTopic.countDocuments();
  } catch {
    focusCount = 0;
  }

  const isBank = category === 'bank';

  // Written blueprints from official documents:
  // - BCS: BPSC official exam page (general/technical 900 each).
  // - Bank: BB AD (General) syllabus notice 38/2026 (erecruitment.bb.org.bd PDF).
  const writtenSlugs = isBank
    ? (['bb-ad-written'] as const)
    : (['bcs-written-general', 'bcs-written-technical'] as const);
  const writtenBlueprints = (
    await Promise.all(
      writtenSlugs.map((slug) =>
        getBlueprintForTrack(slug).catch(() => ({ blueprint: null }))
      )
    )
  ).map((r, i) =>
    r.blueprint
      ? {
          ...r.blueprint,
          titleBn: isBank
            ? 'বাংলাদেশ ব্যাংক AD (General)'
            : i === 0
              ? 'সাধারণ ক্যাডার'
              : 'কারিগরি/পেশাগত ক্যাডার',
        }
      : null
  ).filter(Boolean) as any[];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-10">
      <nav className="text-xs font-bold text-slate-400" aria-label="ব্রেডক্রাম্ব">
        <Link href="/prepare" className="hover:text-[#0F766E]">প্রস্তুতি</Link>
        <span className="mx-1.5">›</span>
        <Link href={`/prepare/${category}`} className="hover:text-[#0F766E]">{cat.labelBn}</Link>
        <span className="mx-1.5">›</span>
        <span className="text-slate-700">লিখিত প্রস্তুতি</span>
      </nav>

      <header className="mt-3 max-w-2xl">
        <h1 className="m-0 text-2xl font-black text-slate-900">
          {cat.labelBn} — লিখিত পরীক্ষার প্রস্তুতি
        </h1>
        <p className="m-0 mt-2 text-sm text-slate-600 leading-relaxed">
          {isBank
            ? 'ব্যাংক লিখিত পরীক্ষায় প্রিলিমিনারির পরের ধাপ হলো লেখা: ফোকাস রাইটিং, অনুবাদ, যুক্তিভিত্তিক লেখা ও গণিত। নিচে বাংলাদেশ ব্যাংক AD (General)-এর অফিসিয়াল বিজ্ঞপ্তি অনুযায়ী যাচাই করা বণ্টন দেওয়া হলো; অন্যান্য ব্যাংক/সমন্বিত নিয়োগের প্যাটার্ন নিজ নিজ সার্কুলার অনুযায়ী বদলায়।'
            : 'বিসিএস লিখিত পরীক্ষা (মোট ৯০০ নম্বর) ক্যাডার ও বিষয় অনুযায়ী সাজানো হয়। এই পেজ লেখার অনুশীলনের রিসোর্সগুলো এক জায়গায় রাখে; পূর্ণ বিষয়ভিত্তিক লিখিত মক পরবর্তী ধাপে যুক্ত হলে এখানেই আসবে।'}
        </p>
      </header>

      {writtenBlueprints.length > 0 && (
        <section className="mt-6 space-y-4">
          {writtenBlueprints.map((bp: any) => (
            <article key={bp.trackSlug} className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
              <h2 className="m-0 text-base font-black text-slate-900">
                লিখিত নম্বর বণ্টন — {bp.titleBn} (মোট {toBnDigits(bp.totalMarks)} নম্বর)
              </h2>
              <div className="mt-4 space-y-2.5">
                {bp.subjects.map((s: any) => {
                  const pct = Math.max(3, Math.round((s.marks / bp.totalMarks) * 100));
                  return (
                    <div key={s.subjectKey} className="flex items-center gap-3">
                      <Link
                        href={`/prepare/${category}/written/${s.subjectKey}?track=${bp.trackSlug}`}
                        className="w-44 sm:w-56 shrink-0 text-sm font-bold text-slate-800 hover:text-[#0F766E] hover:underline"
                      >
                        {s.labelBn}
                      </Link>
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
              <p className="m-0 mt-4 text-[11px] text-slate-400 leading-relaxed">
                {bp.passMark ? <>গড় পাস নম্বর {toBnDigits(bp.passMark)} (৫০%) · </> : null}সূত্র:{' '}
                <a href={bp.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-[#0F766E] hover:underline">
                  {bp.sourceName}
                </a>{' '}
                · {formatLastCheckedBn(bp.lastCheckedAt)}
              </p>
            </article>
          ))}
          {!isBank && (
            <p className="m-0 text-xs text-slate-500 leading-relaxed">
              সাধারণ ও কারিগরি/পেশাগত — দুই ক্যাডারের জন্যই লিখিত মোট ৯০০ নম্বর; পার্থক্য শুধু বাংলা (২০০ বনাম ১০০), সাধারণ বিজ্ঞান ও
              প্রযুক্তির বদলে পদ-সংশ্লিষ্ট বিষয় (২০০)। উভয় ক্যাডারের জন্য পছন্দক্রম দিলে পদ-সংশ্লিষ্ট বিষয়ের অতিরিক্ত ২০০ নম্বরের
              পরীক্ষা হয় (মোট ১১০০; BPSC অফিসিয়াল পেজ অনুযায়ী)। মৌখিক পরীক্ষা ৪৭তম বিসিএস থেকে ১০০ নম্বর (SRO
              412-I/2024, গেজেট ১১ ডিসেম্বর ২০২৪ — BPSC পেজে পুরনো ২০০ নম্বরের বিবরণ এখনো রয়েছে)। বিষয়ের নামে ক্লিক
              করলে বিষয়ভিত্তিক পেজ খুলবে।
            </p>
          )}
          {isBank && (
            <p className="m-0 text-xs text-slate-500 leading-relaxed">
              উপরের বণ্টন বাংলাদেশ ব্যাংক AD (General)-এর অফিসিয়াল সিলেবাস বিজ্ঞপ্তি (৩৮/২০২৬, ০৪ মে ২০২৬) অনুযায়ী
              যাচাই করা। বিজ্ঞপ্তিতে লিখিত পরীক্ষার সময়সীমা ছাপা নেই। অন্যান্য ব্যাংক/সমন্বিত নিয়োগের লিখিত প্যাটার্ন
              আলাদা হতে পারে — নিজের সার্কুলার যাচাই করে নাও। বিষয়ের নামে ক্লিক করলে বিষয়ভিত্তিক পেজ খুলবে।
            </p>
          )}
        </section>
      )}

      {focusCount > 0 && (
        <p className="m-0 mt-3 text-xs font-bold text-[#0F766E]">
          ফোকাস রাইটিং ক্যাটালগে এখন {toBnDigits(focusCount)}টি টপিক আছে
        </p>
      )}

      <section className="mt-6 grid sm:grid-cols-2 gap-4">
        {RESOURCES.map((r) => (
          <article key={r.href} className="bg-white border border-slate-200 rounded-2xl p-5">
            <h2 className="m-0 text-base font-black text-slate-900">{r.title}</h2>
            <p className="m-0 mt-1.5 text-sm text-slate-600 leading-relaxed">{r.desc}</p>
            <Link href={r.href} className="mt-3 inline-block text-sm font-bold text-[#0F766E] hover:underline">
              {r.cta} →
            </Link>
          </article>
        ))}
        <article className="bg-white border border-slate-200 rounded-2xl p-5">
          <h2 className="m-0 text-base font-black text-slate-900">যুক্তি ও গঠন</h2>
          <p className="m-0 mt-1.5 text-sm text-slate-600 leading-relaxed">
            ভূমিকা–মূল আলোচনা–সিদ্ধান্ত গঠন, তথ্যনির্দেশক ব্যবহার এবং সময়মতো শেষ করার অভ্যাস — ফোকাস রাইটিং টপিকগুলোর
            ভেতরেই এই অনুশীলন আছে। টাইম ধরে লেখো, তারপর নিজের খসড়া নিজেই যাচাই করো।
          </p>
          <Link href="/focus-writing" className="mt-3 inline-block text-sm font-bold text-[#0F766E] hover:underline">
            টপিক বেছে লেখা শুরু করো →
          </Link>
        </article>
        <article className="bg-white border border-slate-200 rounded-2xl p-5">
          <h2 className="m-0 text-base font-black text-slate-900">প্রিলিমিনারি শক্ত করো</h2>
          <p className="m-0 mt-1.5 text-sm text-slate-600 leading-relaxed">
            লিখিতের ভিত্তি প্রিলিমিনারির বিষয়গুলোতেই — টপিক নোট পড়ে, বিগত বছরের প্রশ্ন দিয়ে আর ফুল মক দিয়ে প্রস্তুতি
            সম্পূর্ণ করো।
          </p>
          <Link href={`/prepare/${category}`} className="mt-3 inline-block text-sm font-bold text-[#0F766E] hover:underline">
            {cat.labelBn} প্রিলিমিনারি ট্র্যাকে ফিরো →
          </Link>
        </article>
      </section>

      <p className="m-0 mt-6 text-[11px] text-slate-400 leading-relaxed max-w-2xl">
        নম্বর বণ্টন বা ধারার কোনো নির্দিষ্ট দাবি এখানে করা হয়নি — প্রতিটি সার্কুলারের বিজ্ঞপ্তিই চূড়ান্ত। বিজ্ঞপ্তি
        প্রকাশ হলে সংশ্লিষ্ট ট্র্যাকের ব্লুপ্রিন্টে সূত্রসহ তা যুক্ত করা হবে।
      </p>
    </div>
  );
}
