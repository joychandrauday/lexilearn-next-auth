import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connectDb } from '../../../../lib/db';
import TopicNote from '../../../../lib/models/TopicNote';
import {
  getCategory,
  getDefaultTrackSlug,
  getTrack,
  PRIORITY_LABEL_BN,
  sourceSubjectKeys,
} from '../../../../lib/prepare/blueprints';
import { getBlueprintForTrack, getCategoryTopics, getMasteryByTopic } from '../../../../lib/prepare/queries';
import { getPrepareSubject, getPrepareTopic, topicDisplayLabel } from '../../../../lib/prepare/taxonomy';
import { toBnDigits } from '../../../../lib/bn-digits';
import { auth } from '../../../../lib/auth';
import JsonLd from '../../../../components/seo/JsonLd';
import { buildBreadcrumbSchema } from '../../../../lib/seo/schema';
import { buildCanonicalAlternates, buildOgMetadata } from '../../../../lib/seo/metadata';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; subject: string }>;
}): Promise<Metadata> {
  const { category, subject } = await params;
  const cat = getCategory(category);
  const subj = getPrepareSubject(subject);
  if (!cat || !subj) return { title: 'প্রস্তুতি' };
  const title = `${cat.labelBn} পরীক্ষায় ${subj.labelBn} — সবচেয়ে বেশি আসা টপিক`;
  const description = `বিগত বছরের প্রশ্ন গুনে সাজানো ${subj.labelBn} এর টপিক তালিকা: কোন টপিক থেকে কত প্রশ্ন, কতটা পেপারে এসেছে, আর নোট ও টেস্টের লিংক।`;
  return {
    title,
    description,
    alternates: buildCanonicalAlternates(`/prepare/${category}/${subject}`),
    openGraph: buildOgMetadata({
      title,
      description,
      path: `/prepare/${category}/${subject}`,
      badge: cat.labelBn,
    }),
  };
}

export default async function SubjectPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string; subject: string }>;
  searchParams: Promise<{ track?: string }>;
}) {
  const { category, subject } = await params;
  const { track: trackParam } = await searchParams;
  const cat = getCategory(category);
  const subj = getPrepareSubject(subject);
  if (!cat || !subj) notFound();

  const trackSlug =
    trackParam && getTrack(trackParam)?.categorySlug === category
      ? trackParam
      : getDefaultTrackSlug(category);
  const { blueprint } = trackSlug
    ? await getBlueprintForTrack(trackSlug).catch(() => ({ blueprint: null }))
    : { blueprint: null };
  const section = blueprint?.subjects.find(
    (s) => s.subjectKey === subject || sourceSubjectKeys(s).includes(subject)
  );
  const subjectKeys = section ? sourceSubjectKeys(section) : [subject];
  const displayLabel = section?.labelBn || subj.labelBn;

  const allTopics = await getCategoryTopics(category).catch(() => []);
  const topics = allTopics
    .filter((t) => subjectKeys.includes(t.subjectKey))
    .sort((a, b) => b.frequencyScore - a.frequencyScore);

  // Note availability (published notes only count as "নোট আছে").
  const noteKeys = new Set<string>();
  try {
    await connectDb();
    const notes = await TopicNote.find(
      { topicKey: { $in: topics.map((t) => t.topicKey) }, status: 'published' },
      { topicKey: 1 }
    ).lean();
    for (const n of notes as any[]) noteKeys.add(n.topicKey);
  } catch {
    /* ignore */
  }

  const session = await auth().catch(() => null);
  const mastery = session?.user?.email
    ? await getMasteryByTopic(session.user.email).catch(() => new Map())
    : new Map();

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 sm:py-10">
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'হোম', url: '/' },
          { name: 'প্রস্তুতি', url: '/prepare' },
          { name: cat.labelBn, url: `/prepare/${category}` },
          { name: displayLabel, url: `/prepare/${category}/${subject}` },
        ])}
      />
      <nav className="text-xs font-bold text-slate-400" aria-label="ব্রেডক্রাম্ব">
        <Link href="/prepare" className="hover:text-[#0F766E]">প্রস্তুতি</Link>
        <span className="mx-1.5">›</span>
        <Link href={`/prepare/${category}${trackSlug ? `?track=${trackSlug}` : ''}`} className="hover:text-[#0F766E]">{cat.labelBn}</Link>
        <span className="mx-1.5">›</span>
        <span className="text-slate-700">{displayLabel}</span>
      </nav>

      <header className="mt-3">
        <h1 className="m-0 text-2xl font-black text-slate-900 leading-snug">
          {cat.labelBn} — {displayLabel}: সবচেয়ে বেশি আসা টপিক
        </h1>
        <p className="m-0 mt-2 text-sm text-slate-600 leading-relaxed max-w-2xl">
          ক্রমটা দাবি নয় — বিগত বছরের যাচাই করা প্রশ্ন গুনে হিসাব করা। ওপরের টপিকগুলো থেকে পরীক্ষায় প্রশ্ন আসে সবচেয়ে
          বেশি, তাই এখান থেকে শুরু করা সবচেয়ে লাভজনক।
        </p>
      </header>

      {topics.length === 0 ? (
        <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <p className="m-0 font-bold text-slate-800">এই বিষয়ে এখনো কোনো প্রকাশযোগ্য প্রশ্ন গণনা করা হয়নি</p>
          <p className="m-0 mt-1 text-xs text-slate-500">ফ্রিকোয়েন্সি গণনা চললে এই তালিকা এখানে আসবে।</p>
        </div>
      ) : (
        <ol className="m-0 mt-6 p-0 list-none space-y-2.5">
          {topics.map((t, i) => {
            const m = mastery.get(t.topicKey);
            const avg = t.totalPapers > 0 ? (t.questionCount / t.totalPapers).toFixed(1) : '0';
            return (
              <li key={t.topicKey}>
                <Link
                  href={`/prepare/${category}/${subject}/${t.topicKey}${trackSlug ? `?track=${trackSlug}` : ''}`}
                  className="flex items-center gap-3 sm:gap-4 bg-white border border-slate-200 rounded-2xl px-4 py-3.5 hover:border-[#0F766E] transition group"
                >
                  <span className="w-8 h-8 shrink-0 rounded-lg bg-slate-900 text-white flex items-center justify-center text-xs font-black">
                    {toBnDigits(i + 1)}
                  </span>
                  <span className="flex-1 min-w-0">
                    <span className="block font-black text-slate-900 group-hover:text-[#0F766E] truncate">
                      {topicDisplayLabel(getPrepareTopic(t.topicKey), t.topicKey)}
                    </span>
                    <span className="block text-xs text-slate-500 mt-0.5">
                      {toBnDigits(t.papersContaining)}টা পেপারে {toBnDigits(t.questionCount)}টা প্রশ্ন · গড়ে পেপারপ্রতি{' '}
                      {toBnDigits(avg)}টা
                      {m && m.attempts > 0 && (
                        <> · তোমার স্কোর: {m.accuracy !== null ? `${toBnDigits(m.accuracy)}%` : 'তথ্য কম'} ({toBnDigits(m.attempts)}টা প্রশ্নে)</>
                      )}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-1 shrink-0">
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                        t.priority === 'high'
                          ? 'bg-[#0F766E]/10 text-[#0F766E] border border-[#0F766E]/25'
                          : t.priority === 'regular'
                            ? 'bg-[#C5A880]/20 text-[#7a5f36] border border-[#C5A880]/40'
                            : 'bg-slate-100 text-slate-500 border border-slate-200'
                      }`}
                    >
                      {PRIORITY_LABEL_BN[t.priority]}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400">
                      {noteKeys.has(t.topicKey) ? 'নোট আছে' : 'নোট আসছে'}
                    </span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
