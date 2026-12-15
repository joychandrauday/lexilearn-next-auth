import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import {
  getCategory,
  getDefaultTrackSlug,
  getTrack,
  PRIORITY_LABEL_BN,
  sourceSubjectKeys,
} from '../../../../../lib/prepare/blueprints';
import {
  getBlueprintForTrack,
  getCategoryTopics,
  getMasteryByTopic,
  getTopicNoteForDisplay,
  getTopicPyQuestions,
} from '../../../../../lib/prepare/queries';
import { getPrepareSubject, getPrepareTopic } from '../../../../../lib/prepare/taxonomy';
import { topicSlug } from '../../../../../lib/prepare/test-sets';
import { toBnDigits } from '../../../../../lib/bn-digits';
import { auth } from '../../../../../lib/auth';
import PyQuestionList, { type HubQuestion } from '../../../../../components/prepare/PyQuestionList';
import SaveTopicButton from '../../../../../components/prepare/SaveTopicButton';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; subject: string; topic: string }>;
}): Promise<Metadata> {
  const { category, subject, topic } = await params;
  const cat = getCategory(category);
  const t = getPrepareTopic(topic);
  if (!cat || !t) return { title: 'প্রস্তুতি | OwlPrep' };
  return {
    title: `${cat.labelBn} পরীক্ষায় ${t.labelBn} — বিগত বছরের প্রশ্ন ও নোট | OwlPrep`,
    description: `${t.labelBn}: বিগত বছরের যাচাই করা প্রশ্ন, দরকারি ট্রিকস, সাধারণ ফাঁদ আর টপিক টেস্ট — ${cat.labelBn} প্রস্তুতির জন্য এক পেজে।`,
    alternates: { canonical: `https://growwithowl.com/prepare/${category}/${subject}/${topic}` },
    openGraph: {
      title: `${cat.labelBn} পরীক্ষায় ${t.labelBn} | OwlPrep`,
      description: `বিগত বছরের প্রশ্ন ও নোট — ${t.labelBn} (${cat.labelBn} প্রস্তুতি)`,
      type: 'article',
    },
  };
}

export default async function TopicHubPage({
  params,
  searchParams,
}: {
  params: Promise<{ category: string; subject: string; topic: string }>;
  searchParams: Promise<{ track?: string }>;
}) {
  const { category, subject, topic: topicKey } = await params;
  const { track: trackParam } = await searchParams;
  const cat = getCategory(category);
  const topic = getPrepareTopic(topicKey);
  const subj = getPrepareSubject(subject);
  if (!cat || !topic || !subj) notFound();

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
  const sectionKeys = section ? sourceSubjectKeys(section) : [subject];
  if (!sectionKeys.includes(topic.subjectKey)) notFound();

  const [allTopics, noteInfo, py, session] = await Promise.all([
    getCategoryTopics(category).catch(() => []),
    getTopicNoteForDisplay(topicKey, category).catch(() => ({ note: null, published: false, resources: [] })),
    getTopicPyQuestions(category, topic.subjectKey, topicKey, 30).catch(() => ({ total: 0, rawTotal: 0, questions: [] })),
    auth().catch(() => null),
  ]);

  const ordered = allTopics
    .filter((t) => sectionKeys.includes(t.subjectKey))
    .sort((a, b) => b.frequencyScore - a.frequencyScore);
  const row = ordered.find((t) => t.topicKey === topicKey);
  const idx = ordered.findIndex((t) => t.topicKey === topicKey);
  const nextTopic = idx >= 0 && idx + 1 < ordered.length ? ordered[idx + 1] : null;

  const masteryMap = session?.user?.email
    ? await getMasteryByTopic(session.user.email).catch(() => new Map())
    : new Map();
  const mastery = masteryMap.get(topicKey);

  const hubQuestions: HubQuestion[] = (py.questions as any[]).map((d) => ({
    sourceId: d.sourceId,
    question: d.question,
    options: d.options,
    examTags: d.isPractice ? [] : d.examTags || [],
    exam: d.isPractice ? null : d.exam || null,
    year: d.isPractice ? null : d.year ?? null,
    isPractice: Boolean(d.isPractice),
    repeatCount: d.repeatCount || 1,
  }));

  const note = noteInfo.note;

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-10">
      <nav className="text-xs font-bold text-slate-600" aria-label="ব্রেডক্রাম্ব">
        <Link href="/prepare" className="hover:text-[#0F766E]">প্রস্তুতি</Link>
        <span className="mx-1.5">›</span>
        <Link href={`/prepare/${category}`} className="hover:text-[#0F766E]">{cat.labelBn}</Link>
        <span className="mx-1.5">›</span>
        <Link href={`/prepare/${category}/${subject}${trackSlug ? `?track=${trackSlug}` : ''}`} className="hover:text-[#0F766E]">
          {section?.labelBn || subj.labelBn}
        </Link>
        <span className="mx-1.5">›</span>
        <span className="text-slate-700">{topic.labelBn}</span>
      </nav>

      <header className="mt-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="m-0 text-2xl font-black text-slate-900">{topic.labelBn}</h1>
          {row && (
            <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-[#0F766E]/10 text-[#0F766E] border border-[#0F766E]/25">
              {PRIORITY_LABEL_BN[row.priority]}
            </span>
          )}
        </div>
        {row ? (
          <p className="m-0 mt-1.5 text-sm text-slate-600">
            {cat.labelBn} পরীক্ষায় গত {toBnDigits(row.totalPapers)}টা পেপারে এই টপিক থেকে {toBnDigits(row.questionCount)}টা
            প্রশ্ন এসেছে (পেপারপ্রতি গড়ে {toBnDigits((row.questionCount / Math.max(1, row.totalPapers)).toFixed(1))}টা)।
          </p>
        ) : (
          <p className="m-0 mt-1.5 text-sm text-slate-500">এই ক্যাটাগরিতে এই টপিকের ফ্রিকোয়েন্সি এখনো গণনা করা হয়নি।</p>
        )}
        {mastery && mastery.attempts > 0 && (
          <p className="m-0 mt-1 text-xs font-bold text-[#0F766E]">
            তোমার স্কোর: {mastery.accuracy !== null ? `${toBnDigits(mastery.accuracy)}%` : 'তথ্য কম'} ({toBnDigits(mastery.attempts)}টা প্রশ্নে)
          </p>
        )}
      </header>

      <section className="mt-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <h2 className="m-0 text-base font-black text-slate-900">নোট</h2>
        {noteInfo.published && note?.noteBn ? (
          <div className="mt-2 space-y-3 text-[15px] leading-relaxed text-slate-800">
            {String(note.noteBn).split(/\n{2,}/).map((para: string, i: number) => (
              <p key={i} className="m-0">{para}</p>
            ))}
            {Array.isArray(note.tricks) && note.tricks.length > 0 && (
              <div>
                <h3 className="m-0 text-sm font-black text-slate-900">মনে রাখার ট্রিকস</h3>
                <ul className="m-0 mt-1.5 pl-5 space-y-1 text-sm">
                  {note.tricks.map((t: string, i: number) => <li key={i}>{t}</li>)}
                </ul>
              </div>
            )}
            {Array.isArray(note.traps) && note.traps.length > 0 && (
              <div>
                <h3 className="m-0 text-sm font-black text-slate-900">সাধারণ ফাঁদ</h3>
                <ul className="m-0 mt-1.5 pl-5 space-y-1 text-sm">
                  {note.traps.map((t: string, i: number) => <li key={i}>{t}</li>)}
                </ul>
              </div>
            )}
          </div>
        ) : (
          <div className="mt-2">
            <p className="m-0 text-sm text-slate-600 leading-relaxed">
              এই টপিকের নোট এখনো তৈরি হচ্ছে। নিচের সম্পর্কিত উপকরণ আর বিগত বছরের প্রশ্ন দিয়েই শুরু করতে পারো — নোট তৈরি
              হলে এখানেই যুক্ত হবে।
            </p>
          </div>
        )}
        {noteInfo.resources.length > 0 && (
          <div className="mt-4">
            <h3 className="m-0 text-sm font-black text-slate-900">সম্পর্কিত উপকরণ</h3>
            <ul className="m-0 mt-1.5 p-0 list-none space-y-1.5">
              {noteInfo.resources.map((r: any, i: number) => (
                <li key={i}>
                  <Link href={r.url} className="text-sm font-bold text-[#0F766E] hover:underline">
                    {r.labelBn} →
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="mt-5 flex flex-wrap gap-2">
          <Link
            href={`/tests/${topicSlug(category, topic.subjectKey, topicKey, 10)}`}
            className="rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-bold px-4 py-2.5"
          >
            টপিক টেস্ট দাও (১০ প্রশ্ন)
          </Link>
          <Link
            href={`/tests/${topicSlug(category, topic.subjectKey, topicKey, 25)}`}
            className="rounded-xl border border-slate-300 text-slate-800 text-sm font-bold px-4 py-2.5 hover:border-[#0F766E]"
          >
            টপিক টেস্ট দাও (২৫ প্রশ্ন)
          </Link>
          <SaveTopicButton categorySlug={category} subjectKey={subject} topicKey={topicKey} />
        </div>
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="m-0 text-lg font-black text-slate-900">বিগত বছরের প্রশ্ন</h2>
          <p className="m-0 text-xs text-slate-500">
            {toBnDigits(py.total)}টা অনন্য প্রশ্ন{py.rawTotal !== py.total ? ` (${toBnDigits(py.rawTotal)}টি আসল এন্ট্রি থেকে)` : ''} · প্রথম{' '}
            {toBnDigits(hubQuestions.length)}টা দেখানো হচ্ছে · উত্তরে চাপ দিলে যাচাই হবে
          </p>
        </div>
        <div className="mt-4">
          <PyQuestionList questions={hubQuestions} />
        </div>
      </section>

      {nextTopic && (
        <nav className="mt-8 bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="m-0 text-[11px] font-bold text-slate-600">পরের টপিক (ফ্রিকোয়েন্সি ক্রমে)</p>
            <p className="m-0 mt-0.5 font-black text-slate-900">{getPrepareTopic(nextTopic.topicKey)?.labelBn}</p>
          </div>
          <Link
            href={`/prepare/${category}/${subject}/${nextTopic.topicKey}${trackSlug ? `?track=${trackSlug}` : ''}`}
            className="text-sm font-bold text-[#0F766E] hover:underline"
          >
            সেখানে যাও →
          </Link>
        </nav>
      )}
    </div>
  );
}
