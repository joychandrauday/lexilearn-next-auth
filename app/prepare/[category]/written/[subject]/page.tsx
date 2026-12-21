import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  getCategory,
  getTrack,
  formatLastCheckedBn,
  sourceSubjectKeys,
} from '../../../../../lib/prepare/blueprints';
import { getBlueprintForTrack } from '../../../../../lib/prepare/queries';
import { getPrepareSubject, getTopicsForSubject } from '../../../../../lib/prepare/taxonomy';
import { toBnDigits } from '../../../../../lib/bn-digits';
import { buildCanonicalAlternates } from '../../../../../lib/seo/metadata';

export const dynamic = 'force-dynamic';

const WRITTEN_TRACKS_BY_CATEGORY: Record<string, readonly string[]> = {
  bcs: ['bcs-written-general', 'bcs-written-technical'],
  // Bank: BB AD (General) written only — verified from the official
  // syllabus notice; other bank written patterns vary by circular.
  bank: ['bb-ad-written'],
};

// Practice tools linked per written subject (existing site tools only).
const SUBJECT_TOOLS: Record<string, Array<{ labelBn: string; href: string; desc: string }>> = {
  bangla: [
    { labelBn: 'ফোকাস রাইটিং অনুশীলন', href: '/focus-writing', desc: 'বাংলা রচনা/ফোকাস লেখার টপিক ব্যাংক' },
    { labelBn: 'অনুবাদ স্টুডিও', href: '/translation', desc: 'বাংলা↔ইংরেজি অনুবাদ অনুশীলন' },
  ],
  english: [
    { labelBn: 'Focus Writing অনুশীলন', href: '/focus-writing', desc: 'English essay/focus writing topics' },
    { labelBn: 'Translation Studio', href: '/translation', desc: 'Bangla↔English translation practice' },
  ],
  'bangladesh-affairs': [
    { labelBn: 'ফোকাস রাইটিং অনুশীলন', href: '/focus-writing', desc: 'সমসাময়িক বিষয়ে লেখার টপিক ব্যাংক' },
  ],
  'international-affairs': [
    { labelBn: 'ফোকাস রাইটিং অনুশীলন', href: '/focus-writing', desc: 'আন্তর্জাতিক বিষয়ে essay অনুশীলন' },
  ],
  math: [
    { labelBn: 'ফোকাস রাইটিং অনুশীলন', href: '/focus-writing', desc: 'যুক্তি ব্যাখ্যা করে লেখার অনুশীলন' },
  ],
  'general-science': [
    { labelBn: 'ফোকাস রাইটিং অনুশীলন', href: '/focus-writing', desc: 'বিজ্ঞানভিত্তিক রচনা অনুশীলন' },
  ],
  'post-related': [
    { labelBn: 'ফোকাস রাইটিং অনুশীলন', href: '/focus-writing', desc: 'সাধারণ লেখার কাঠামো অনুশীলন (পদ-সংশ্লিষ্ট সিলেবাস ক্যাডারভেদে BPSC বিস্তারিত সিলেবাসে)' },
  ],
  'focus-writing-english': [
    { labelBn: 'Focus Writing অনুশীলন', href: '/focus-writing', desc: 'English essay/focus writing topics' },
    { labelBn: 'Translation Studio', href: '/translation', desc: 'Bangla↔English translation practice' },
  ],
  'focus-writing-bangla': [
    { labelBn: 'ফোকাস রাইটিং অনুশীলন', href: '/focus-writing', desc: 'বাংলা ফোকাস রচনার টপিক ব্যাংক' },
    { labelBn: 'অনুবাদ স্টুডিও', href: '/translation', desc: 'বাংলা↔ইংরেজি অনুবাদ অনুশীলন' },
  ],
  'translation-bn-en': [
    { labelBn: 'অনুবাদ স্টুডিও', href: '/translation', desc: 'বাংলা থেকে ইংরেজি অনুবাদ অনুশীলন' },
    { labelBn: 'Focus Writing অনুশীলন', href: '/focus-writing', desc: 'লেখার গঠন অনুশীলন' },
  ],
  'analytical-writing': [
    { labelBn: 'ফোকাস রাইটিং অনুশীলন', href: '/focus-writing', desc: 'যুক্তি ব্যাখ্যা করে লেখার অনুশীলন' },
  ],
  'bangla-grammar': [
    { labelBn: 'ফোকাস রাইটিং অনুশীলন', href: '/focus-writing', desc: 'বাংলা লেখার অনুশীলন' },
  ],
  'english-proficiency': [
    { labelBn: 'Translation Studio', href: '/translation', desc: 'ইংরেজি বাক্য গঠন অনুশীলন' },
    { labelBn: 'Focus Writing অনুশীলন', href: '/focus-writing', desc: 'English writing practice' },
  ],
  'banking-gk': [
    { labelBn: 'ফোকাস রাইটিং অনুশীলন', href: '/focus-writing', desc: 'ব্যাংকিং বিষয়ে লেখার অনুশীলন' },
  ],
  'general-knowledge': [
    { labelBn: 'ফোকাস রাইটিং অনুশীলন', href: '/focus-writing', desc: 'সমসাময়িক বিষয়ে লেখার টপিক ব্যাংক' },
  ],
};

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; subject: string }>;
}): Promise<Metadata> {
  const { category, subject } = await params;
  const cat = getCategory(category);
  const subjectLabel = getPrepareSubject(subject)?.labelBn || subject.replace(/-/g, ' ');
  return {
    title: cat ? `${cat.labelBn} লিখিত — ${subjectLabel}` : `লিখিত প্রস্তুতি — ${subjectLabel}`,
    description: cat
      ? `${cat.labelBn} লিখিত পরীক্ষায় ${subjectLabel} বিষয়ের নম্বর বণ্টন, সিলেবাস টপিক ও লেখার অনুশীলন।`
      : `${subjectLabel} বিষয়ের লিখিত পরীক্ষার নম্বর বণ্টন, সিলেবাস টপিক ও লেখার অনুশীলন।`,
    alternates: buildCanonicalAlternates(`/prepare/${category}/written/${subject}`),
  };
}

export default async function WrittenSubjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string; subject: string }>;
  searchParams: Promise<{ track?: string }>;
}) {
  const { category, subject } = await params;
  const { track: trackParam } = await searchParams;
  const cat = getCategory(category);
  const tracksForCategory = WRITTEN_TRACKS_BY_CATEGORY[category] || [];
  if (!cat || tracksForCategory.length === 0) notFound();

  const selected =
    trackParam && tracksForCategory.includes(trackParam)
      ? trackParam
      : tracksForCategory[0];
  const { blueprint } = await getBlueprintForTrack(selected).catch(() => ({ blueprint: null }));
  if (!blueprint) notFound();
  const section = blueprint.subjects.find((s) => s.subjectKey === subject);
  if (!section) notFound();

  const track = getTrack(selected);
  const sourceKeys = sourceSubjectKeys(section).filter((k) => getPrepareSubject(k));
  const topics = sourceKeys.flatMap((k) =>
    getTopicsForSubject(k).map((t) => ({ ...t, subjectKeyShown: k }))
  );
  const tools = SUBJECT_TOOLS[subject] || SUBJECT_TOOLS['post-related'];
  const otherTrack = tracksForCategory.find((t) => t !== selected) || null;
  const otherTrackLabel = otherTrack ? getTrack(otherTrack)?.labelBn || otherTrack : '';

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-10">
      <nav className="text-xs font-bold text-slate-400" aria-label="ব্রেডক্রাম্ব">
        <Link href="/prepare" className="hover:text-[#0F766E]">প্রস্তুতি</Link>
        <span className="mx-1.5">›</span>
        <Link href={`/prepare/${category}`} className="hover:text-[#0F766E]">{cat.labelBn}</Link>
        <span className="mx-1.5">›</span>
        <Link href={`/prepare/${category}/written`} className="hover:text-[#0F766E]">লিখিত প্রস্তুতি</Link>
        <span className="mx-1.5">›</span>
        <span className="text-slate-700">{section.labelBn}</span>
      </nav>

      <header className="mt-3 max-w-2xl">
        <h1 className="m-0 text-2xl font-black text-slate-900">
          {section.labelBn} — লিখিত ({toBnDigits(section.marks)} নম্বর)
        </h1>
        <p className="m-0 mt-2 text-sm text-slate-600 leading-relaxed">
          {track?.labelBn} · মোট লিখিত {toBnDigits(blueprint.totalMarks)} নম্বর
          {blueprint.passMark ? (
            <>
              , গড় পাস {toBnDigits(blueprint.passMark)} (৫০%)
            </>
          ) : null}
          । এই বিষয়ের নম্বর বণ্টন সরকারি বিজ্ঞপ্তি/অফিসিয়াল পেজ থেকে যাচাই করা (নিচে সূত্র)।
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {otherTrack && (
            <Link
              href={`/prepare/${category}/written/${subject}?track=${otherTrack}`}
              className="text-xs font-bold px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-[#0F766E]"
            >
              অন্য ট্র্যাক: {otherTrackLabel} →
            </Link>
          )}
          <Link
            href={`/prepare/${category}/written`}
            className="text-xs font-bold px-3 py-1.5 rounded-xl border border-slate-200 bg-white text-slate-700 hover:border-[#0F766E]"
          >
            লিখিত হাব →
          </Link>
        </div>
      </header>

      <section className="mt-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <h2 className="m-0 text-base font-black text-slate-900">লেখার অনুশীলন</h2>
        <div className="mt-3 grid sm:grid-cols-2 gap-3">
          {tools.map((t) => (
            <Link
              key={t.href + t.labelBn}
              href={t.href}
              className="block border border-slate-200 rounded-xl p-4 hover:border-[#0F766E] hover:shadow-sm transition"
            >
              <span className="text-sm font-black text-slate-900">{t.labelBn}</span>
              <span className="block mt-1 text-xs text-slate-600 leading-relaxed">{t.desc}</span>
              <span className="mt-2 inline-block text-xs font-bold text-[#0F766E]">খুলো →</span>
            </Link>
          ))}
        </div>
        {subject === 'post-related' && (
          <p className="m-0 mt-3 text-xs text-slate-500 leading-relaxed">
            পদ-সংশ্লিষ্ট বিষয়ের বিস্তারিত সিলেবাস ক্যাডারভেদে BPSC-এর “লিখিত পরীক্ষার বিস্তারিত সিলেবাস”-এ দেওয়া
            থাকে — নিজের ক্যাডারের সিলেবাস সেখান থেকে যাচাই করে নাও।
          </p>
        )}
      </section>

      {topics.length > 0 && (
        <section className="mt-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <h2 className="m-0 text-base font-black text-slate-900">সিলেবাস টপিক ও প্রিলিমিনারি ভিত্তি</h2>
          <p className="m-0 mt-1 text-xs text-slate-500 leading-relaxed">
            লিখিতের ধারণা প্রিলিমিনারির টপিকগুলোতেই তৈরি হয় — প্রতিটি টপিকের নোট ও বিগত বছরের প্রশ্ন দেখো।
          </p>
          <ul className="m-0 mt-3 p-0 list-none grid sm:grid-cols-2 gap-2">
            {topics.map((t) => (
              <li key={t.key}>
                <Link
                  href={`/prepare/${category}/${t.subjectKeyShown}/${t.key}`}
                  className="block text-sm font-bold text-slate-800 hover:text-[#0F766E] border border-slate-100 rounded-xl px-3.5 py-2.5 hover:border-[#0F766E]"
                >
                  {t.labelEn || t.canonical} →
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="m-0 mt-6 text-[11px] text-slate-400 leading-relaxed max-w-2xl">
        সূত্র:{' '}
        <a href={blueprint.sourceUrl} target="_blank" rel="noopener noreferrer" className="font-bold text-[#0F766E] hover:underline">
          {blueprint.sourceName}
        </a>{' '}
        · {formatLastCheckedBn(blueprint.lastCheckedAt)} · ব্লুপ্রিন্ট সংস্করণ {toBnDigits(blueprint.version)}
        {category === 'bcs' && (
          <>
            {' '}· মৌখিক পরীক্ষা ১০০ নম্বর (৪৭তম বিসিএস থেকে; SRO 412-I/2024, গেজেট ১১ ডিসেম্বর ২০২৪ — BPSC পেজে
            পুরনো ২০০ নম্বরের বিবরণ এখনো আছে)।
          </>
        )}
        {blueprint.sourceNoteBn && <span className="block mt-1">{blueprint.sourceNoteBn}</span>}
      </p>
    </div>
  );
}
