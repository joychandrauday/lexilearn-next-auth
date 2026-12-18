import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import mongoose from 'mongoose';
import { connectDb } from '../../../lib/db';
import Circular from '../../../lib/models/Circular';
import {
  CIRCULAR_CATEGORY_LABEL_BN,
  CIRCULAR_STATUS_LABEL_BN,
  bnDate,
  daysLeftFrom,
} from '../../../lib/circulars';
import { toBnDigits } from '../../../lib/bn-digits';
import JsonLd from '../../../components/seo/JsonLd';
import { buildBreadcrumbSchema, buildFaqSchema } from '../../../lib/seo/schema';
import CircularViewTracker from '../../../components/seo/CircularViewTracker';
import Footer from '../../../components/Footer';

export const revalidate = 300;

function prepareCategoryForCircular(cat?: string): string {
  if (cat === 'bcs' || cat === 'bank' || cat === 'ntrca' || cat === 'primary') return cat;
  return 'govt';
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) return { title: 'সার্কুলার' };
  await connectDb();
  const doc = (await Circular.findById(id).lean()) as any;
  if (!doc || !doc.sourceUrl) return { title: 'সার্কুলার' };

  const catLabel = CIRCULAR_CATEGORY_LABEL_BN[doc.category as keyof typeof CIRCULAR_CATEGORY_LABEL_BN] || 'সরকারি চাকরি';
  const deadlineText = doc.deadline ? `আবেদনের শেষ তারিখ ${bnDate(doc.deadline)}। ` : '';
  return {
    title: `${doc.titleBn} — ${catLabel} সার্কুলার ও পরীক্ষার প্রস্তুতি`,
    description: `${doc.organisation}-এর ${doc.titleBn} বিজ্ঞপ্তি। ${deadlineText}যাচাই করা সূত্র (${doc.sourceName}) ও প্রস্তুতির সিলেবাস দেখুন।`,
    alternates: {
    canonical: `https://growwithowl.com/circulars/${id}`,
    languages: { 'bn-BD': `https://growwithowl.com/circulars/${id}`, bn: `https://growwithowl.com/circulars/${id}` },
  },
    openGraph: {
      title: `${doc.titleBn} | OwlPrep`,
      description: `${doc.organisation} — ${deadlineText}সূত্র: ${doc.sourceName}`,
      url: `https://growwithowl.com/circulars/${id}`,
      type: 'article',
    },
  };
}

export default async function CircularDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!mongoose.Types.ObjectId.isValid(id)) notFound();

  await connectDb();
  const doc = (await Circular.findById(id).lean()) as any;
  if (!doc || !doc.sourceUrl) notFound();

  const daysLeft = daysLeftFrom(doc.deadline);
  const examDaysLeft = daysLeftFrom(doc.examDate);
  const prepareSlug = prepareCategoryForCircular(doc.category);
  const catLabel = CIRCULAR_CATEGORY_LABEL_BN[doc.category as keyof typeof CIRCULAR_CATEGORY_LABEL_BN] || 'অন্যান্য';
  const statusLabel = CIRCULAR_STATUS_LABEL_BN[doc.status as keyof typeof CIRCULAR_STATUS_LABEL_BN] || 'চলমান';

  const faqs = [
    {
      question: `${doc.titleBn}-এ আবেদনের শেষ তারিখ কবে?`,
      answer: doc.deadline
        ? `যাচাই করা সূত্র (${doc.sourceName}) অনুযায়ী আবেদনের শেষ তারিখ ${bnDate(doc.deadline)}।`
        : 'মূল বিজ্ঞপ্তিতে আবেদনের শেষ তারিখ উল্লেখ রয়েছে; বিস্তারিত মূল সূত্রে দেখুন।',
    },
    {
      question: `${doc.titleBn} সার্কুলারের তথ্য কীভাবে যাচাই করা হয়েছে?`,
      answer: `এই সার্কুলারের প্রতিটি তারিখ ও পদসংখ্যা ${doc.sourceName}-এর মূল বিজ্ঞপ্তি থেকে সর্বশেষ ${bnDate(doc.lastCheckedAt)} তারিখে যাচাই করা হয়েছে।`,
    },
    {
      question: `${catLabel} পরীক্ষার প্রস্তুতি কীভাবে শুরু করব?`,
      answer: `OwlPrep-এর ${catLabel} সিলেবাস হাব, বিগত বছরের যাচাই করা প্রশ্নব্যাংক ও ফুল মক টেস্ট দিয়ে আজই প্রস্তুতি শুরু করা যাবে।`,
    },
  ];

  const breadcrumb = buildBreadcrumbSchema([
    { name: 'হোম', url: '/' },
    { name: 'সার্কুলার', url: '/circulars' },
    { name: doc.titleBn, url: `/circulars/${id}` },
  ]);

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1A2E2A]">
      <JsonLd data={[breadcrumb, buildFaqSchema(faqs)]} />
      <CircularViewTracker circularId={id} category={doc.category} title={doc.titleBn} />

      <main className="max-w-3xl mx-auto px-4 py-8 sm:py-10 space-y-6">
        <nav aria-label="ব্রেডক্রাম্ব" className="text-xs font-bold text-[#1A2E2A]/60">
          <Link href="/" className="hover:text-[#0B5A54]">হোম</Link>
          <span className="mx-1.5">›</span>
          <Link href="/circulars" className="hover:text-[#0B5A54]">সার্কুলার</Link>
          <span className="mx-1.5">›</span>
          <span className="text-[#1A2E2A]">{doc.titleBn}</span>
        </nav>

        <article className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/60 p-5 sm:p-7 space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="bg-white border border-[#C5A880]/60 px-2.5 py-0.5 rounded-full text-[#1A2E2A]">
              {catLabel}
            </span>
            <span className="bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full text-emerald-800">
              {statusLabel}
            </span>
            {daysLeft !== null && (
              <span className="bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full text-amber-900">
                {daysLeft === 0 ? 'আজ শেষ দিন' : `${toBnDigits(daysLeft)} দিন বাকি`}
              </span>
            )}
          </div>

          <h1 className="text-xl sm:text-2xl font-black text-[#1A2E2A] m-0 leading-snug">
            {doc.titleBn}
          </h1>
          <p className="text-sm font-bold text-[#0B5A54] m-0">
            প্রতিষ্ঠান: {doc.organisation}
            {doc.noticeNo ? ` · স্মারক: ${doc.noticeNo}` : ''}
          </p>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm bg-white rounded-xl border border-[#C5A880]/40 p-4 m-0">
            <div>
              <dt className="text-xs font-bold text-[#1A2E2A]/60">আবেদনের শেষ তারিখ</dt>
              <dd className="m-0 font-bold text-[#1A2E2A]">
                {doc.deadline ? bnDate(doc.deadline) : 'মূল বিজ্ঞপ্তি দেখুন'}
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-[#1A2E2A]/60">পরীক্ষার তারিখ</dt>
              <dd className="m-0 font-bold text-[#1A2E2A]">
                {doc.examDate
                  ? `${bnDate(doc.examDate)}${examDaysLeft !== null ? ` (${toBnDigits(examDaysLeft)} দিন বাকি)` : ''}`
                  : 'এখনো ঘোষিত হয়নি'}
              </dd>
            </div>
            {(doc.posts || doc.post) && (
              <div>
                <dt className="text-xs font-bold text-[#1A2E2A]/60">পদ</dt>
                <dd className="m-0 font-bold text-[#1A2E2A]">{doc.posts || doc.post}</dd>
              </div>
            )}
            {typeof doc.vacancies === 'number' && doc.vacancies > 0 && (
              <div>
                <dt className="text-xs font-bold text-[#1A2E2A]/60">শূন্যপদ</dt>
                <dd className="m-0 font-bold text-[#1A2E2A]">{toBnDigits(doc.vacancies)}টি</dd>
              </div>
            )}
            <div>
              <dt className="text-xs font-bold text-[#1A2E2A]/60">মূল সূত্র</dt>
              <dd className="m-0">
                <a
                  href={doc.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#0B5A54] underline"
                >
                  {doc.sourceName} ↗
                </a>
              </dd>
            </div>
            <div>
              <dt className="text-xs font-bold text-[#1A2E2A]/60">সর্বশেষ যাচাই</dt>
              <dd className="m-0 font-bold text-[#1A2E2A]">{bnDate(doc.lastCheckedAt)}</dd>
            </div>
          </dl>

          {doc.noteBn && (
            <p className="text-sm text-[#1A2E2A]/85 m-0 leading-relaxed">{doc.noteBn}</p>
          )}

          <div className="pt-2 flex flex-wrap gap-2.5">
            <Link
              href={`/prepare/${prepareSlug}`}
              className="inline-flex items-center px-4 py-2.5 rounded-xl bg-[#0B5A54] text-white text-xs sm:text-sm font-bold no-underline hover:bg-[#094742]"
            >
              {catLabel} সিলেবাস ও প্রস্তুতি →
            </Link>
            <Link
              href={`/prepare/${prepareSlug}/mock`}
              className="inline-flex items-center px-4 py-2.5 rounded-xl bg-white border border-[#C5A880] text-[#1A2E2A] text-xs sm:text-sm font-bold no-underline hover:border-[#0B5A54]"
            >
              ফুল মক টেস্ট দিন
            </Link>
            <Link
              href="/daily-10"
              className="inline-flex items-center px-4 py-2.5 rounded-xl bg-white border border-[#C5A880] text-[#1A2E2A] text-xs sm:text-sm font-bold no-underline hover:border-[#0B5A54]"
            >
              আজকের ১০ প্রশ্ন
            </Link>
          </div>
        </article>

        <section className="bg-white rounded-2xl border border-[#C5A880]/50 p-5 sm:p-6 space-y-4">
          <h2 className="text-base sm:text-lg font-black text-[#1A2E2A] m-0">
            সাধারণ জিজ্ঞাসা (FAQ)
          </h2>
          <div className="space-y-3">
            {faqs.map((f) => (
              <div key={f.question} className="border-b border-stone-100 last:border-0 pb-3 last:pb-0">
                <h3 className="text-sm font-bold text-[#0B5A54] m-0">{f.question}</h3>
                <p className="text-xs sm:text-sm text-[#1A2E2A]/80 m-0 mt-1 leading-relaxed">{f.answer}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
