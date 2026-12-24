import type { Metadata } from 'next';
import Link from 'next/link';
import {
  ArrowRightOutlined,
  BookOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  ClockCircleOutlined,
  FileTextOutlined,
  LinkOutlined,
  SafetyCertificateOutlined,
} from '@ant-design/icons';
import { connectDb } from '../../lib/db';
import Circular from '../../lib/models/Circular';
import {
  CIRCULAR_CATEGORY_LABEL_BN,
  CIRCULAR_STATUS_LABEL_BN,
  bnDate,
  closeExpiredCirculars,
  daysLeftFrom,
} from '../../lib/circulars';
import { toBnDigits } from '../../lib/bn-digits';
import CircularFollowButton from '../../components/CircularFollowButton';
import CircularViewTracker from '../../components/seo/CircularViewTracker';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema, buildFaqSchema } from '../../lib/seo/schema';
import { buildCanonicalAlternates, buildOgMetadata } from '../../lib/seo/metadata';
import Footer from '../../components/Footer';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'সার্কুলার ও শেষ তারিখ',
  description:
    'সরকারি ও ব্যাংকের চলমান সার্কুলার, আবেদনের শেষ তারিখ ও পরীক্ষার তারিখ — সূত্রসহ যাচাই করা, প্রতিদিন আপডেট।',
  alternates: buildCanonicalAlternates('/circulars'),
  openGraph: buildOgMetadata({
    title: 'সার্কুলার ও শেষ তারিখ',
    description:
      'সরকারি ও ব্যাংকের চলমান সার্কুলার, আবেদনের শেষ তারিখ ও পরীক্ষার তারিখ — সূত্রসহ যাচাই করা, প্রতিদিন আপডেট।',
    path: '/circulars',
    badge: 'চাকরির সার্কুলার',
  }),
};

function daysChip(days: number | null) {
  if (days === null) return null;
  const style =
    days <= 3
      ? 'bg-rose-50 text-rose-700 border-rose-200'
      : days <= 7
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-emerald-50 text-emerald-800 border-emerald-200';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-black ${style}`}>
      <ClockCircleOutlined />
      {days === 0 ? 'আজ শেষ দিন!' : `${toBnDigits(days)} দিন বাকি`}
    </span>
  );
}

function CircularCard({ c }: { c: any }) {
  const id = String(c._id);
  const firstParagraph = String(c.noteBn || '').split(/\n\s*\n/)[0].trim();
  const teaser = firstParagraph.length > 190 ? `${firstParagraph.slice(0, 190)}…` : firstParagraph;

  return (
    <article className="rounded-3xl border border-[#C5A880]/45 bg-white p-5 shadow-sm transition-colors hover:border-[#0B5A54]/40">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-full border border-[#C5A880]/60 bg-[#FFF9EE] px-2.5 py-0.5 text-[10px] font-black text-[#1A2E2A]">
          {CIRCULAR_CATEGORY_LABEL_BN[c.category] || c.category}
        </span>
        <span className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-[10px] font-black text-emerald-800">
          {CIRCULAR_STATUS_LABEL_BN[c.status] || c.status}
        </span>
        {daysChip(c.daysLeft)}
        <CircularFollowButton circularId={id} />
      </div>

      <h3 className="m-0 mt-2 text-base font-black leading-snug text-[#1A2E2A] sm:text-lg">
        <Link
          href={`/circulars/${id}`}
          className="text-[#1A2E2A] underline decoration-transparent underline-offset-4 transition-colors hover:text-[#0B5A54] hover:decoration-[#0B5A54]"
        >
          {c.titleBn}
        </Link>
      </h3>
      <p className="m-0 mt-1 text-xs font-semibold text-[#1A2E2A]/60">
        {c.organisation}
        {c.posts ? ` · ${c.posts}` : ''}
      </p>

      <dl className="m-0 mt-3 grid gap-2 rounded-2xl border border-[#E7DFD0] bg-[#FFFDF6] p-3 text-xs sm:grid-cols-2">
        <div>
          <dt className="m-0 font-bold text-[#1A2E2A]/50">আবেদনের শেষ তারিখ</dt>
          <dd className="m-0 mt-0.5 flex flex-wrap items-center gap-1.5 font-black text-[#1A2E2A]">
            <CalendarOutlined className="text-[#0B5A54]" />
            {c.deadline ? bnDate(c.deadline) : 'মূল বিজ্ঞপ্তিতে দেখুন'}
          </dd>
        </div>
        <div>
          <dt className="m-0 font-bold text-[#1A2E2A]/50">পরীক্ষার তারিখ</dt>
          <dd className="m-0 mt-0.5 font-black text-[#1A2E2A]">
            {c.examDate
              ? `${bnDate(c.examDate)}${c.examDaysLeft !== null ? ` · ${toBnDigits(c.examDaysLeft)} দিন` : ''}`
              : 'এখনো ঘোষিত হয়নি'}
          </dd>
        </div>
        <div>
          <dt className="m-0 font-bold text-[#1A2E2A]/50">মূল সূত্র</dt>
          <dd className="m-0 mt-0.5">
            {c.sourceUrl ? (
              <a
                href={c.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-bold text-[#0B5A54] underline decoration-[#C5A880] underline-offset-2 hover:decoration-[#0B5A54]"
              >
                <LinkOutlined /> {c.sourceName} ↗
              </a>
            ) : (
              <span className="font-bold text-rose-700">সূত্র নেই</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="m-0 font-bold text-[#1A2E2A]/50">সর্বশেষ যাচাই</dt>
          <dd className="m-0 mt-0.5 font-bold text-[#1A2E2A]">{bnDate(c.lastCheckedAt)}</dd>
        </div>
      </dl>

      {teaser ? (
        <p className="m-0 mt-3 text-xs leading-6 text-[#1A2E2A]/70">{teaser}</p>
      ) : null}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-[#E7DFD0] pt-3">
        <Link
          href={`/circulars/${id}`}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#0B5A54] px-3.5 py-2 text-xs font-black !text-[#FFF9EE] no-underline transition-colors hover:bg-[#094742]"
        >
          বিস্তারিত ও প্রস্তুতি <ArrowRightOutlined />
        </Link>
        {c.sourceUrl ? (
          <a
            href={c.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="text-[11px] font-bold text-[#0B5A54] underline underline-offset-2"
          >
            মূল বিজ্ঞপ্তি ↗
          </a>
        ) : null}
      </div>
    </article>
  );
}

function SectionHeading({ id, title, count }: { id: string; title: string; count: number }) {
  return (
    <div className="mb-3 flex items-center justify-between gap-2">
      <h2 id={id} className="m-0 text-sm font-black uppercase tracking-wider text-[#0B5A54]">
        {title}
      </h2>
      <span className="rounded-full border border-[#C5A880]/50 bg-white px-2.5 py-0.5 text-[10px] font-black text-[#1A2E2A]/60">
        {toBnDigits(count)}টি
      </span>
    </div>
  );
}

export default async function CircularsPage({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const { category = 'all' } = await searchParams;
  await connectDb();
  await closeExpiredCirculars();

  const allOpenDocs = (await Circular.find({ status: { $in: ['open', 'exam'] } }).lean()) as any[];
  const categoryCounts: Record<string, number> = { all: allOpenDocs.length };
  for (const d of allOpenDocs) {
    if (d.category) categoryCounts[d.category] = (categoryCounts[d.category] || 0) + 1;
  }

  const filter: any = { status: { $in: ['open', 'exam'] } };
  if (category !== 'all') filter.category = category;

  const docs = (await Circular.find(filter).lean()) as any[];
  const circulars = docs
    .map((d) => ({ ...d, daysLeft: daysLeftFrom(d.deadline), examDaysLeft: daysLeftFrom(d.examDate) }))
    .sort((a, b) => {
      const da = a.deadline ? new Date(a.deadline).getTime() : Infinity;
      const dbb = b.deadline ? new Date(b.deadline).getTime() : Infinity;
      return da - dbb;
    });

  const openList = circulars.filter((c) => c.status === 'open');
  const examList = circulars.filter((c) => c.status === 'exam');
  const activeFilterEntries = Object.entries(CIRCULAR_CATEGORY_LABEL_BN).filter(
    ([key]) => (categoryCounts[key] || 0) > 0
  );
  const lastChecked = allOpenDocs.reduce<Date | null>((max, d) => {
    if (!d.lastCheckedAt) return max;
    const t = new Date(d.lastCheckedAt);
    return !max || t > max ? t : max;
  }, null);

  const faqs = [
    {
      question: 'OwlPrep সার্কুলার তালিকা কীভাবে যাচাই করা হয়?',
      answer:
        'প্রতিটি সার্কুলার মূল নিয়োগকারী প্রতিষ্ঠানের বিজ্ঞপ্তি দেখে যাচাই করা হয় এবং পাশে মূল সূত্রের লিংক ও শেষ যাচাইয়ের তারিখ দেওয়া থাকে।',
    },
    {
      question: 'সার্কুলারের আবেদনের শেষ তারিখ পার হলে কী হয়?',
      answer:
        'আবেদনের সময়সীমা শেষ হলে সার্কুলারটি স্বয়ংক্রিয়ভাবে বন্ধ তালিকাভুক্ত হয়, যাতে বিভ্রান্তিকর পুরনো ডেডলাইন না দেখায়।',
    },
  ];
  const breadcrumb = buildBreadcrumbSchema([
    { name: 'হোম', url: '/' },
    { name: 'সার্কুলার ও শেষ তারিখ', url: '/circulars' },
  ]);

  return (
    <div className="min-h-screen bg-[#FAF8F3] pb-20">
      <CircularViewTracker circularId="list" category={category} title="সার্কুলার ও শেষ তারিখ" />
      <JsonLd data={[breadcrumb, buildFaqSchema(faqs)]} />

      <header className="border-b border-[#C5A880]/40 bg-[#FFF9EE]">
        <div className="mx-auto max-w-6xl px-4 py-7">
          <nav aria-label="ব্রেডক্রাম্ব" className="text-[11px] font-bold text-[#1A2E2A]/55">
            <Link href="/" className="hover:text-[#0B5A54]">হোম</Link>
            <span className="mx-1.5">›</span>
            <span className="text-[#1A2E2A]">সার্কুলার</span>
          </nav>

          <div className="mt-3 grid gap-5 lg:grid-cols-[1fr_auto] lg:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[#C5A880]/60 bg-white px-3 py-1 text-[10px] font-black uppercase tracking-wider text-[#0B5A54]">
                <SafetyCertificateOutlined /> সূত্রসহ যাচাই করা
              </span>
              <h1 className="m-0 mt-2 text-2xl font-black tracking-tight text-[#1A2E2A] sm:text-3xl">
                সার্কুলার ও শেষ তারিখ
              </h1>
              <p className="m-0 mt-2 max-w-2xl text-xs leading-relaxed text-[#1A2E2A]/70 sm:text-sm">
                বিসিএস, ব্যাংক, প্রাইমারি, এনটিআরসিএ ও অন্যান্য সরকারি চাকরির চলমান সার্কুলার।
                প্রতিটি তারিখের পাশে মূল সূত্রের লিংক আর শেষ যাচাইয়ের তারিখ দেওয়া আছে।
              </p>
            </div>

            <dl className="m-0 grid grid-cols-3 gap-2">
              {[
                { label: 'চলমান', value: allOpenDocs.length },
                { label: 'ক্যাটাগরি', value: activeFilterEntries.length },
                { label: 'শেষ যাচাই', value: lastChecked ? bnDate(lastChecked) : '—' },
              ].map((s) => (
                <div key={s.label} className="rounded-2xl border border-[#E7DFD0] bg-white px-3 py-2 text-center">
                  <dt className="m-0 text-[9px] font-black uppercase tracking-wider text-[#1A2E2A]/45">{s.label}</dt>
                  <dd className="m-0 mt-0.5 text-xs font-black text-[#1A2E2A]">{typeof s.value === 'number' ? toBnDigits(s.value) : s.value}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </header>

      <main className="mx-auto mt-5 grid max-w-6xl gap-6 px-4 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div className="space-y-6">
          <section aria-labelledby="filter-heading" className="rounded-2xl border border-[#C5A880]/50 bg-white p-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <h2 id="filter-heading" className="m-0 text-[11px] font-black uppercase tracking-wider text-[#1A2E2A]/60">
                ক্যাটাগরি বাছাই করুন
              </h2>
              {category !== 'all' && (
                <Link href="/circulars" className="text-[10px] font-bold text-[#0B5A54] underline">সব দেখুন</Link>
              )}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[{ key: 'all', label: 'সব' }, ...activeFilterEntries.map(([key, label]) => ({ key, label }))].map((c) => {
                const active = category === c.key;
                return (
                  <Link
                    key={c.key}
                    href={c.key === 'all' ? '/circulars' : `/circulars?category=${c.key}`}
                    aria-current={active ? 'page' : undefined}
                    className={`rounded-xl border px-3 py-1.5 text-xs font-bold no-underline transition-colors ${
                      active
                        ? 'border-[#0B5A54] bg-[#0B5A54] !text-[#FFF9EE]'
                        : 'border-transparent text-[#1A2E2A]/80 hover:border-[#C5A880]/50 hover:bg-[#FAF8F3]'
                    }`}
                  >
                    {c.label} ({toBnDigits(categoryCounts[c.key] || 0)})
                  </Link>
                );
              })}
            </div>
          </section>

          {circulars.length === 0 ? (
            <section className="rounded-3xl border border-[#C5A880]/50 bg-white p-8 text-center">
              <BookOutlined className="text-3xl text-[#C5A880]" />
              <h2 className="m-0 mt-2 text-base font-black text-[#1A2E2A]">এখন কোনো যাচাই করা সার্কুলার নেই</h2>
              <p className="m-0 mt-1 text-xs leading-relaxed text-[#1A2E2A]/60">
                নতুন সার্কুলার এলে এখানে সূত্রসহ যোগ হবে। এর মধ্যে প্রস্তুতি চালিয়ে যান।
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Link href="/prepare" className="rounded-xl bg-[#0B5A54] px-4 py-2 text-xs font-black !text-[#FFF9EE] no-underline">প্রস্তুতি দেখুন</Link>
                <Link href="/today" className="rounded-xl border border-[#C5A880] bg-white px-4 py-2 text-xs font-black text-[#1A2E2A] no-underline">আজকের পড়া</Link>
              </div>
            </section>
          ) : (
            <>
              {openList.length > 0 && (
                <section aria-labelledby="open-heading">
                  <SectionHeading id="open-heading" title="আবেদন চলছে" count={openList.length} />
                  <div className="space-y-3">
                    {openList.map((c) => <CircularCard key={String(c._id)} c={c} />)}
                  </div>
                </section>
              )}

              {examList.length > 0 && (
                <section aria-labelledby="exam-heading">
                  <SectionHeading id="exam-heading" title="পরীক্ষার তারিখ ঘোষিত" count={examList.length} />
                  <div className="space-y-3">
                    {examList.map((c) => <CircularCard key={String(c._id)} c={c} />)}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          <section className="rounded-2xl border border-[#C5A880]/50 bg-white p-5">
            <h2 className="m-0 flex items-center gap-2 text-sm font-black text-[#1A2E2A]">
              <CheckCircleOutlined className="text-[#0B5A54]" /> কীভাবে পড়বেন
            </h2>
            <ol className="m-0 mt-3 list-none space-y-2.5 p-0 text-xs leading-6 text-[#1A2E2A]/75">
              {[
                'প্রথমে আবেদনের শেষ তারিখ আর দিন বাকি দেখে নিন।',
                'মূল বিজ্ঞপ্তির লিংক থেকে যোগ্যতা ও ফি মিলিয়ে নিন।',
                'তারপর বিস্তারিত পেজে প্রস্তুতির লিংকগুলো ব্যবহার করুন।',
              ].map((line, i) => (
                <li key={line} className="flex gap-2">
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B5A54] text-[10px] font-black text-white">
                    {toBnDigits(i + 1)}
                  </span>
                  <span>{line}</span>
                </li>
              ))}
            </ol>
          </section>

          <section className="rounded-2xl border border-[#C5A880]/50 bg-white p-5">
            <h2 className="m-0 flex items-center gap-2 text-sm font-black text-[#1A2E2A]">
              <FileTextOutlined className="text-[#0B5A54]" /> দ্রুত লিংক
            </h2>
            <ul className="m-0 mt-3 list-none space-y-1.5 p-0 text-xs font-bold">
              {[
                { href: '/prepare', label: 'সব পরীক্ষার প্রস্তুতি' },
                { href: '/question-bank', label: 'প্রশ্নব্যাংক' },
                { href: '/today', label: 'আজকের পড়া' },
                { href: '/feedback', label: 'ফিডব্যাক পাঠান' },
              ].map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="flex items-center justify-between rounded-lg px-2 py-1.5 text-[#1A2E2A]/80 no-underline hover:bg-[#FAF8F3] hover:text-[#0B5A54]">
                    {l.label} <ArrowRightOutlined className="text-[10px]" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>

          <section className="rounded-2xl border border-[#C5A880]/50 bg-[#FFF9EE] p-5">
            <h2 className="m-0 text-sm font-black text-[#1A2E2A]">সূত্র নীতি</h2>
            <p className="m-0 mt-2 text-xs leading-6 text-[#1A2E2A]/70">
              সূত্র ছাড়া কোনো তারিখ প্রকাশ করা হয় না। প্রতিটি সার্কুলার মূল বিজ্ঞপ্তি দেখে যাচাই করা হয়।
            </p>
            <Link href="/source-policy" className="mt-2 inline-block text-xs font-black text-[#0B5A54] underline">
              সূত্র নীতিমালা পড়ুন →
            </Link>
          </section>
        </aside>
      </main>
      <Footer />
    </div>
  );
}
