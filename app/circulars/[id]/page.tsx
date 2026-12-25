import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import mongoose from 'mongoose';
import {
  ArrowRightOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  LinkOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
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
import CircularNote from '../../../components/circulars/CircularNote';
import CircularFollowButton from '../../../components/CircularFollowButton';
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

function DaysChip({ days }: { days: number | null }) {
  if (days === null) return null;
  const style =
    days <= 3
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : days <= 7
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-black ${style}`}>
      <ClockCircleOutlined />
      {days === 0 ? 'আজ শেষ দিন' : `${toBnDigits(days)} দিন বাকি`}
    </span>
  );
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
        ? `যাচাই করা সূত্র (${doc.sourceName}) অনুযায়ী আবেদনের শেষ তারিখ ${bnDate(doc.deadline)}।`
        : 'মূল বিজ্ঞপ্তিতে আবেদনের শেষ তারিখ উল্লেখ রয়েছে; বিস্তারিত মূল সূত্রে দেখুন।',
    },
    {
      question: `${doc.titleBn} সার্কুলারের তথ্য কীভাবে যাচাই করা হয়েছে?`,
      answer: `এই সার্কুলারের প্রতিটি তারিখ ও পদসংখ্যা ${doc.sourceName}-এর মূল বিজ্ঞপ্তি থেকে সর্বশেষ ${bnDate(doc.lastCheckedAt)} তারিখে যাচাই করা হয়েছে।`,
    },
    {
      question: `${catLabel} পরীক্ষার প্রস্তুতি কীভাবে শুরু করবেন?`,
      answer: `OwlPrep-এর ${catLabel} সিলেবাস হাব, বিগত বছরের যাচাই করা প্রশ্নব্যাংক ও ফুল মক টেস্ট দিয়ে আজই প্রস্তুতি শুরু করা যাবে।`,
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

      <div className="mx-auto max-w-6xl px-4 py-6 sm:py-8">
        <nav aria-label="ব্রেডক্রাম্ব" className="mb-4 text-[11px] font-bold text-[#1A2E2A]/60">
          <Link href="/" className="hover:text-[#0B5A54]">হোম</Link>
          <span className="mx-1.5">›</span>
          <Link href="/circulars" className="hover:text-[#0B5A54]">সার্কুলার</Link>
          <span className="mx-1.5">›</span>
          <span className="text-[#1A2E2A]">{doc.titleBn}</span>
        </nav>

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_310px]">
          <main className="space-y-4">
            <article className="overflow-hidden rounded-3xl border border-[#C5A880]/60 bg-[#FFF9EE]">
              <div className="border-b border-[#C5A880]/40 px-5 py-4 sm:px-6">
                <div className="flex flex-wrap items-center gap-2 text-[10px] font-black">
                  <span className="rounded-full border border-[#C5A880]/60 bg-white px-2.5 py-0.5 text-[#1A2E2A]">{catLabel}</span>
                  <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-emerald-800">{statusLabel}</span>
                  <DaysChip days={daysLeft} />
                  <CircularFollowButton circularId={id} showChannels />
                </div>
                <h1 className="m-0 mt-2 text-xl font-black leading-snug text-[#1A2E2A] sm:text-2xl">
                  {doc.titleBn}
                </h1>
                <p className="m-0 mt-1.5 text-sm font-bold text-[#0B5A54]">
                  {doc.organisation}
                  {doc.noticeNo ? ` · স্মারক: ${doc.noticeNo}` : ''}
                </p>
              </div>

              <dl className="m-0 grid gap-px bg-[#E7DFD0] sm:grid-cols-2">
                <div className="bg-white px-4 py-3">
                  <dt className="m-0 flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#1A2E2A]/45">
                    <CalendarOutlined /> আবেদনের শেষ তারিখ
                  </dt>
                  <dd className="m-0 mt-1 text-sm font-black text-[#1A2E2A]">
                    {doc.deadline ? bnDate(doc.deadline) : 'মূল বিজ্ঞপ্তি দেখুন'}
                  </dd>
                </div>
                <div className="bg-white px-4 py-3">
                  <dt className="m-0 flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#1A2E2A]/45">
                    <CalendarOutlined /> পরীক্ষার তারিখ
                  </dt>
                  <dd className="m-0 mt-1 text-sm font-black text-[#1A2E2A]">
                    {doc.examDate
                      ? `${bnDate(doc.examDate)}${examDaysLeft !== null ? ` (${toBnDigits(examDaysLeft)} দিন)` : ''}`
                      : 'এখনো ঘোষিত হয়নি'}
                  </dd>
                </div>
                <div className="bg-white px-4 py-3">
                  <dt className="m-0 text-[10px] font-black uppercase tracking-wider text-[#1A2E2A]/45">পদ</dt>
                  <dd className="m-0 mt-1 text-sm font-black text-[#1A2E2A]">
                    {doc.posts || doc.post || 'মূল বিজ্ঞপ্তিতে দেখুন'}
                    {typeof doc.vacancies === 'number' && doc.vacancies > 0 ? ` · ${toBnDigits(doc.vacancies)}টি শূন্যপদ` : ''}
                  </dd>
                </div>
                <div className="bg-white px-4 py-3">
                  <dt className="m-0 flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-[#1A2E2A]/45">
                    <CheckCircleOutlined /> সর্বশেষ যাচাই
                  </dt>
                  <dd className="m-0 mt-1 text-sm font-black text-[#1A2E2A]">{bnDate(doc.lastCheckedAt)}</dd>
                </div>
              </dl>

              <div className="flex flex-wrap gap-2 px-5 py-4 sm:px-6">
                <Link href={`/prepare/${prepareSlug}`} className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B5A54] px-4 py-2.5 text-xs font-black !text-[#FFF9EE] no-underline hover:bg-[#094742]">
                  {catLabel} সিলেবাস <ArrowRightOutlined />
                </Link>
                <Link href={`/prepare/${prepareSlug}/mock`} className="inline-flex items-center rounded-xl border border-[#C5A880] bg-white px-4 py-2.5 text-xs font-black text-[#1A2E2A] no-underline hover:border-[#0B5A54]">
                  ফুল মক টেস্ট
                </Link>
                <Link href="/daily-10" className="inline-flex items-center rounded-xl border border-[#C5A880] bg-white px-4 py-2.5 text-xs font-black text-[#1A2E2A] no-underline hover:border-[#0B5A54]">
                  আজকের ১০ প্রশ্ন
                </Link>
              </div>
            </article>

            {doc.noteBn ? <CircularNote note={String(doc.noteBn)} /> : null}

            <section aria-labelledby="detail-faq" className="rounded-2xl border border-[#C5A880]/50 bg-white p-5 sm:p-6">
              <h2 id="detail-faq" className="m-0 text-base font-black text-[#1A2E2A] sm:text-lg">
                সাধারণ জিজ্ঞাসা
              </h2>
              <div className="mt-3 space-y-3">
                {faqs.map((f) => (
                  <div key={f.question} className="border-b border-stone-100 pb-3 last:border-0 last:pb-0">
                    <h3 className="m-0 text-sm font-bold text-[#0B5A54]">{f.question}</h3>
                    <p className="m-0 mt-1 text-xs leading-6 text-[#1A2E2A]/80 sm:text-sm">{f.answer}</p>
                  </div>
                ))}
              </div>
            </section>
          </main>

          <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
            <section className="rounded-2xl border border-[#C5A880]/50 bg-white p-5">
              <h2 className="m-0 flex items-center gap-2 text-sm font-black text-[#1A2E2A]">
                <LinkOutlined className="text-[#0B5A54]" /> মূল সূত্র
              </h2>
              <p className="m-0 mt-2 text-xs leading-6 text-[#1A2E2A]/65">
                সব তারিখ ও তথ্য নিয়োগকারী প্রতিষ্ঠানের বিজ্ঞপ্তি থেকে যাচাই করা।
              </p>
              <a
                href={doc.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-2 inline-flex w-full items-center justify-between gap-2 rounded-xl border border-[#C5A880] bg-[#FFF9EE] px-3 py-2 text-xs font-black text-[#0B5A54] no-underline hover:border-[#0B5A54]"
              >
                <span className="truncate">{doc.sourceName}</span> ↗
              </a>
            </section>

            <section className="rounded-2xl border border-[#C5A880]/50 bg-[#FFF9EE] p-5">
              <h2 className="m-0 flex items-center gap-2 text-sm font-black text-[#1A2E2A]">
                <SafetyCertificateOutlined className="text-[#0B5A54]" /> যাচাই নীতি
              </h2>
              <p className="m-0 mt-2 text-xs leading-6 text-[#1A2E2A]/70">
                সূত্র ছাড়া কোনো তারিখ প্রকাশ করা হয় না। ভুল দেখলে জানাতে পারেন — দ্রুত সংশোধন করা হবে।
              </p>
              <Link href="/correction-policy" className="mt-2 inline-block text-xs font-black text-[#0B5A54] underline">
                সংশোধন নীতিমালা →
              </Link>
            </section>

            <section className="rounded-2xl border border-[#C5A880]/50 bg-white p-5">
              <h2 className="m-0 text-sm font-black text-[#1A2E2A]">আরও দেখুন</h2>
              <ul className="m-0 mt-2 list-none space-y-1 p-0 text-xs font-bold">
                {[
                  { href: '/circulars', label: 'সব সার্কুলার' },
                  { href: '/prepare', label: 'প্রস্তুতির হাব' },
                  { href: '/question-bank', label: 'প্রশ্নব্যাংক' },
                  { href: '/today', label: 'আজকের পড়া' },
                ].map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-[#1A2E2A]/80 no-underline hover:bg-[#FAF8F3] hover:text-[#0B5A54]">
                      {l.label} <ArrowRightOutlined className="text-[10px]" />
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
      </div>
      <Footer />
    </div>
  );
}
