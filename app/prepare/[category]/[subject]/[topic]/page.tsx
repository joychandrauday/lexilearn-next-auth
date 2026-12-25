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
import { getPrepareSubject, getPrepareTopic, topicDisplayLabel, subjectDisplayLabelEn } from '../../../../../lib/prepare/taxonomy';
import { topicSlug } from '../../../../../lib/prepare/test-sets';
import { toBnDigits } from '../../../../../lib/bn-digits';
import { auth } from '../../../../../lib/auth';
import PyQuestionList, { type HubQuestion } from '../../../../../components/prepare/PyQuestionList';
import SaveTopicButton from '../../../../../components/prepare/SaveTopicButton';
import LectureSheet from '../../../../../components/prepare/LectureSheet';
import OwlPageContextPublisher from '../../../../../components/AIChat/OwlPageContextPublisher';
import JsonLd from '../../../../../components/seo/JsonLd';
import { buildArticleSchema, buildBreadcrumbSchema, buildFaqSchema } from '../../../../../lib/seo/schema';

export const dynamic = 'force-dynamic';

export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; subject: string; topic: string }>;
}): Promise<Metadata> {
  const { category, subject, topic } = await params;
  const cat = getCategory(category);
  const t = getPrepareTopic(topic);
  if (!cat || !t) return { title: 'প্রস্তুতি' };
  const topicEn = topicDisplayLabel(t);
  return {
    title: `${cat.labelBn} পরীক্ষায় ${topicEn} — বিগত বছরের প্রশ্ন ও নোট`,
    description: `${topicEn}: বিগত বছরের যাচাই করা প্রশ্ন, দরকারি কৌশল, সাধারণ ফাঁদ আর টপিক টেস্ট — ${cat.labelBn} প্রস্তুতির জন্য এক পেজে।`,
    alternates: {
    canonical: `https://growwithowl.com/prepare/${category}/${subject}/${topic}`,
    languages: { 'bn-BD': `https://growwithowl.com/prepare/${category}/${subject}/${topic}`, bn: `https://growwithowl.com/prepare/${category}/${subject}/${topic}` },
  },
    openGraph: {
      title: `${cat.labelBn} পরীক্ষায় ${topicEn}`,
      description: `বিগত বছরের প্রশ্ন ও নোট — ${topicEn} (${cat.labelBn} প্রস্তুতি)`,
      type: 'article',
      images: [
        {
          url: `https://growwithowl.com/api/og?title=${encodeURIComponent(`${cat.labelBn}: ${topicEn}`)}&sub=${encodeURIComponent('বিগত বছরের প্রশ্ন, নোট ও টপিক টেস্ট')}&badge=${encodeURIComponent(cat.labelBn)}`,
          width: 1200,
          height: 675,
          alt: `${cat.labelBn} পরীক্ষায় ${topicEn}`,
        },
      ],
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
  const topicLabel = topicDisplayLabel(topic);
  const subjectLabel = section?.labelBn || subj.labelBn;
  const siblingTopics = ordered.filter((t) => t.topicKey !== topicKey).slice(0, 5);
  const priorityText = row ? PRIORITY_LABEL_BN[row.priority] : 'গুরুত্বপূর্ণ';
  const topicFaqs = [
    {
      question: `${cat.labelBn} পরীক্ষায় ${topicLabel} টপিক থেকে কতটি প্রশ্ন আসে?`,
      answer: row
        ? `${cat.labelBn} পরীক্ষার বিগত ${toBnDigits(row.totalPapers)}টি পেপার বিশ্লেষণে ${topicLabel} টপিক থেকে মোট ${toBnDigits(row.questionCount)}টি প্রশ্ন পাওয়া গেছে (পেপারপ্রতি গড়ে ${toBnDigits((row.questionCount / Math.max(1, row.totalPapers)).toFixed(1))}টি, গুরুত্ব: ${priorityText})।`
        : `${cat.labelBn} সিলেবাসের ${subjectLabel} অংশে ${topicLabel} একটি গুরুত্বপূর্ণ টপিক; নিয়মিত অনুশীলনের মাধ্যমে এই অংশে ভালো নম্বর তোলা যায়।`,
    },
    {
      question: `${topicLabel} প্রস্তুতির সেরা উপায় কী?`,
      answer: `প্রথমে ${topicLabel} টপিকের বিগত ${toBnDigits(py.total)}টি অনন্য প্রশ্ন অনুশীলন করুন, এরপর ১০ বা ২৫ প্রশ্নের টপিক টেস্ট দিয়ে দুর্বল জায়গাগুলো চিহ্নিত করুন।`,
    },
    {
      question: `লগইন ছাড়াই কি ${topicLabel} টপিক টেস্ট দেওয়া যাবে?`,
      answer: `হ্যাঁ, ${topicLabel} টপিকের বিগত বছরের প্রশ্ন অনুশীলন এবং ১০ ও ২৫ প্রশ্নের টপিক টেস্ট সম্পূর্ণ গেস্ট হিসেবেই দেওয়া যায়। প্রগ্রেস ও ভুলের খাতা সংরক্ষণের জন্য ফ্রি অ্যাকাউন্টে লগইন করতে হবে।`,
    },
  ];

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:py-10">
      <OwlPageContextPublisher
        context={{
          route: `/prepare/${category}/${subject}/${topicKey}`,
          surface: 'topic_hub',
          examFocus: cat.labelBn,
          categorySlug: category,
          subjectKey: topic.subjectKey,
          topicKey,
          topicLabelBn: topic.labelBn || topicLabel,
        }}
      />
      <nav className="text-xs font-bold text-slate-600" aria-label="ব্রেডক্রাম্ব">
        <Link href="/prepare" className="hover:text-[#0F766E]">প্রস্তুতি</Link>
        <span className="mx-1.5">›</span>
        <Link href={`/prepare/${category}`} className="hover:text-[#0F766E]">{cat.labelBn}</Link>
        <span className="mx-1.5">›</span>
        <Link href={`/prepare/${category}/${subject}${trackSlug ? `?track=${trackSlug}` : ''}`} className="hover:text-[#0F766E]">
          {section?.labelBn || subj.labelBn}
        </Link>
        <span className="mx-1.5">›</span>
        <span className="text-slate-700">{topicDisplayLabel(topic)}</span>
      </nav>

      <div className="mt-4">
        <LectureSheet
          titleEn={topicDisplayLabel(topic)}
          subjectLabelEn={subjectDisplayLabelEn(subj)}
          priorityLabel={row ? PRIORITY_LABEL_BN[row.priority] : null}
          statsLine={
            row
              ? `${cat.labelBn} পরীক্ষায় গত ${toBnDigits(row.totalPapers)}টা পেপারে এই টপিক থেকে ${toBnDigits(row.questionCount)}টা প্রশ্ন এসেছে (পেপারপ্রতি গড়ে ${toBnDigits((row.questionCount / Math.max(1, row.totalPapers)).toFixed(1))}টা)।`
              : 'এই ক্যাটাগরিতে এই টপিকের ফ্রিকোয়েন্সি এখনো গণনা করা হয়নি।'
          }
          masteryLine={
            mastery && mastery.attempts > 0
              ? `তোমার স্কোর: ${mastery.accuracy !== null ? `${toBnDigits(mastery.accuracy)}%` : 'তথ্য কম'} (${toBnDigits(mastery.attempts)}টা প্রশ্নে)`
              : null
          }
          noteBn={noteInfo.published && note?.noteBn ? String(note.noteBn) : ''}
          tricks={noteInfo.published && Array.isArray(note?.tricks) ? (note.tricks as string[]) : []}
          traps={noteInfo.published && Array.isArray(note?.traps) ? (note.traps as string[]) : []}
        />
      </div>

      {!noteInfo.published && (
        <section className="mt-4 bg-[#FFF9EE] border border-[#C5A880]/50 rounded-2xl p-5 sm:p-6">
          <h2 className="m-0 text-base font-black text-[#1A2E2A]">
            {cat.labelBn} — {topicLabel} প্রস্তুতি নির্দেশিকা ({subjectLabel})
          </h2>
          <p className="m-0 mt-2 text-sm text-[#1A2E2A]/85 leading-relaxed">
            {row
              ? `${subjectLabel} বিষয়ের ${topicLabel} টপিকটি ${cat.labelBn} পরীক্ষার জন্য "${priorityText}" শ্রেণিভুক্ত। আমাদের প্রশ্নব্যাংক বিশ্লেষণে বিগত ${toBnDigits(row.totalPapers)}টি পেপারে এখান থেকে ${toBnDigits(row.questionCount)}টি প্রশ্ন পাওয়া গেছে।`
              : `${subjectLabel} বিষয়ের ${topicLabel} টপিকটি ${cat.labelBn} পরীক্ষার মূল সিলেবাসের অংশ।`}
            {section
              ? ` মূল সিলেবাসে ${subjectLabel} অংশে মোট ${toBnDigits(section.marks)} নম্বর নির্ধারিত রয়েছে।`
              : ''}{' '}
            নিচের {toBnDigits(py.total)}টি যাচাই করা বিগত প্রশ্ন সমাধান করে ১০ বা ২৫ প্রশ্নের টপিক টেস্ট দিন।
          </p>
        </section>
      )}

      <section className="mt-6 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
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

      {siblingTopics.length > 0 && (
        <section className="mt-8 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
          <h2 className="m-0 text-base font-black text-slate-900">
            {subjectLabel}-এর অন্যান্য গুরুত্বপূর্ণ টপিক ({cat.labelBn})
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {siblingTopics.map((sib) => {
              const sibTopic = getPrepareTopic(sib.topicKey);
              return (
                <Link
                  key={sib.topicKey}
                  href={`/prepare/${category}/${subject}/${sib.topicKey}${trackSlug ? `?track=${trackSlug}` : ''}`}
                  className="text-xs font-bold px-3 py-2 rounded-xl bg-[#FAF8F3] border border-[#C5A880]/50 text-[#1A2E2A] hover:border-[#0B5A54] no-underline"
                >
                  {topicDisplayLabel(sibTopic, sib.topicKey)} ({toBnDigits(sib.questionCount)} প্রশ্ন)
                </Link>
              );
            })}
          </div>
          <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap gap-4 text-xs font-bold text-[#0B5A54]">
            <Link href={`/prepare/${category}`} className="hover:underline">
              {cat.labelBn} সম্পূর্ণ সিলেবাস →
            </Link>
            <Link href={`/prepare/${category}/mock`} className="hover:underline">
              {cat.labelBn} ফুল মক টেস্ট →
            </Link>
            <Link href="/question-bank" className="hover:underline">
              সব বিগত প্রশ্নব্যাংক →
            </Link>
            <Link href="/concept-lab" className="hover:underline">
              কনসেপ্ট ল্যাব →
            </Link>
          </div>
        </section>
      )}

      <section className="mt-8 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6">
        <h2 className="m-0 text-base font-black text-slate-900">
          {topicLabel} সম্পর্কিত সাধারণ প্রশ্ন (FAQ)
        </h2>
        <div className="mt-3 space-y-3">
          {topicFaqs.map((f, i) => (
            <div key={i} className="border-t border-slate-100 pt-3 first:border-t-0 first:pt-0">
              <h3 className="m-0 text-sm font-bold text-slate-900">{f.question}</h3>
              <p className="m-0 mt-1 text-xs sm:text-sm text-slate-600 leading-relaxed">{f.answer}</p>
            </div>
          ))}
        </div>
      </section>

      {nextTopic && (
        <nav className="mt-8 bg-white border border-slate-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="m-0 text-[11px] font-bold text-slate-600">পরের টপিক (ফ্রিকোয়েন্সি ক্রমে)</p>
            <p className="m-0 mt-0.5 font-black text-slate-900">{topicDisplayLabel(getPrepareTopic(nextTopic.topicKey))}</p>
          </div>
          <Link
            href={`/prepare/${category}/${subject}/${nextTopic.topicKey}${trackSlug ? `?track=${trackSlug}` : ''}`}
            className="text-sm font-bold text-[#0F766E] hover:underline"
          >
            সেখানে যাও →
          </Link>
        </nav>
      )}

      <JsonLd
        data={[
          buildBreadcrumbSchema([
            { name: 'হোম', url: '/' },
            { name: 'প্রস্তুতি', url: '/prepare' },
            { name: cat.labelBn, url: `/prepare/${category}` },
            { name: subj.labelBn, url: `/prepare/${category}/${subject}` },
            { name: topicLabel, url: `/prepare/${category}/${subject}/${topicKey}` },
          ]),
          buildArticleSchema({
            headline: `${cat.labelBn} পরীক্ষায় ${topicLabel} — বিগত বছরের প্রশ্ন ও নোট`,
            description: `${topicLabel} টপিকের নোট, সাধারণ ভুল ও বিগত বছরের যাচাই করা প্রশ্ন।`,
            url: `/prepare/${category}/${subject}/${topicKey}`,
            datePublished: note?.createdAt ? new Date(note.createdAt).toISOString() : undefined,
            dateModified: note?.updatedAt ? new Date(note.updatedAt).toISOString() : new Date().toISOString(),
          }),
          buildFaqSchema(topicFaqs),
        ]}
      />
    </div>
  );
}
