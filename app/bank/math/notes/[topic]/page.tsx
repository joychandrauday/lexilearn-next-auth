import React from 'react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import Footer from '../../../../../components/Footer';
import JsonLd from '../../../../../components/seo/JsonLd';
import BankMathQuestionList from '../../../../../components/math/BankMathQuestionList';
import { buildCanonicalAlternates, buildOgMetadata } from '../../../../../lib/seo/metadata';
import { buildBreadcrumbSchema } from '../../../../../lib/seo/schema';
import { BANK_MATH_TOPICS, getBankMathTopic, topicStats } from '../../../../../lib/bank-math';
import { toBnDigits } from '../../../../../lib/bn-digits';

export function generateStaticParams() {
  return BANK_MATH_TOPICS.map((t) => ({ topic: t.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ topic: string }>;
}): Promise<Metadata> {
  const { topic: slug } = await params;
  const topic = getBankMathTopic(slug);
  if (!topic) return {};
  const stats = topicStats(topic);
  const title = `${topic.titleBn} — ব্যাংক গণিত প্রশ্ন ও উত্তর`;
  const description = `${topic.desc}। ${stats.total}টি প্রশ্ন উত্তরসহ, যার ${stats.examTagged}টি ব্যাংক পরীক্ষায় এসেছে।`;
  return {
    title,
    description,
    alternates: buildCanonicalAlternates(`/bank/math/notes/${topic.slug}`),
    openGraph: buildOgMetadata({
      title,
      description,
      path: `/bank/math/notes/${topic.slug}`,
      badge: 'ব্যাংক গণিত নোট',
    }),
  };
}

export default async function BankMathTopicPage({
  params,
}: {
  params: Promise<{ topic: string }>;
}) {
  const { topic: slug } = await params;
  const topic = getBankMathTopic(slug);
  if (!topic) notFound();
  const stats = topicStats(topic);
  const breadcrumbSchema = buildBreadcrumbSchema([
    { name: 'হোম', url: 'https://growwithowl.com' },
    { name: 'গণিত স্টুডিও', url: 'https://growwithowl.com/math' },
    { name: 'ব্যাংক গণিত নোট', url: 'https://growwithowl.com/bank/math/notes' },
    { name: topic.titleBn, url: `https://growwithowl.com/bank/math/notes/${topic.slug}` },
  ]);

  return (
    <>
      <JsonLd data={breadcrumbSchema} />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
        <Link href="/bank/math/notes" className="text-sm font-bold text-[#0F766E] no-underline">
          ← সব টপিক
        </Link>
        <header className="mt-3">
          <h1 className="m-0 text-2xl font-black leading-snug text-slate-900 sm:text-3xl">
            {topic.titleBn}
          </h1>
          <p className="m-0 mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
            {topic.desc}। মোট {toBnDigits(stats.total)}টি প্রশ্ন — পরীক্ষায় আসা{' '}
            {toBnDigits(stats.examTagged)}টি, সংখ্যা বদলে আসা {toBnDigits(stats.variants)}টি।
            আগে নিজে চেষ্টা করো, তারপর উত্তর দেখো।
          </p>
        </header>

        <div className="mt-8">
          <BankMathQuestionList questions={topic.questions} topicSlug={topic.slug} />
        </div>

        <nav className="mt-10 flex flex-wrap gap-2">
          {BANK_MATH_TOPICS.filter((t) => t.slug !== topic.slug).map((t) => (
            <Link
              key={t.slug}
              href={`/bank/math/notes/${t.slug}`}
              className="rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-700 no-underline hover:border-[#0F766E] hover:text-[#0F766E]"
            >
              {t.titleBn}
            </Link>
          ))}
        </nav>
      </main>
      <Footer />
    </>
  );
}
