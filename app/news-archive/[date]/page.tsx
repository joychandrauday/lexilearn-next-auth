import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connectDb } from '../../../lib/db';
import NewsArchive from '../../../lib/models/NewsArchive';
import { toBnDigits } from '../../../lib/bn-digits';
import JsonLd from '../../../components/seo/JsonLd';
import { buildArticleSchema, buildBreadcrumbSchema } from '../../../lib/seo/schema';
import Footer from '../../../components/Footer';

export const revalidate = 600;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ date: string }>;
}): Promise<Metadata> {
  const { date } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return { title: 'সংবাদ আর্কাইভ' };
  return {
    title: `${toBnDigits(date)} তারিখের দৈনিক পত্রিকা ও এক্সাম সারসংক্ষেপ`,
    description: `${toBnDigits(date)} তারিখের বিসিএস ও ব্যাংক পরীক্ষার গুরুত্বপূর্ণ জাতীয়, অর্থনীতি, আন্তর্জাতিক ও বিজ্ঞান সংবাদের সারসংক্ষেপ।`,
    alternates: {
    canonical: `https://growwithowl.com/news-archive/${date}`,
    languages: { 'bn-BD': `https://growwithowl.com/news-archive/${date}`, bn: `https://growwithowl.com/news-archive/${date}` },
  },
  };
}

export default async function NewsArchiveDatePage({
  params,
}: {
  params: Promise<{ date: string }>;
}) {
  const { date } = await params;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) notFound();

  await connectDb();
  const items = (await NewsArchive.find({ date }).sort({ createdAt: -1 }).lean()) as any[];
  if (items.length === 0) notFound();

  const breadcrumb = buildBreadcrumbSchema([
    { name: 'হোম', url: '/' },
    { name: 'সংবাদের আর্কাইভ', url: '/news-archive' },
    { name: toBnDigits(date), url: `/news-archive/${date}` },
  ]);
  const article = buildArticleSchema({
    headline: `${toBnDigits(date)} তারিখের দৈনিক পত্রিকা সারসংক্ষেপ`,
    description: `${toBnDigits(items.length)}টি পরীক্ষার উপযোগী সংবাদ সারসংক্ষেপ।`,
    url: `/news-archive/${date}`,
    datePublished: `${date}T07:00:00+06:00`,
    dateModified: items[0]?.updatedAt ? new Date(items[0].updatedAt).toISOString() : `${date}T07:00:00+06:00`,
  });

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1A2E2A]">
      <JsonLd data={[breadcrumb, article]} />
      <main className="max-w-4xl mx-auto px-4 py-8 sm:py-10 space-y-6">
        <nav aria-label="ব্রেডক্রাম্ব" className="text-xs font-bold text-[#1A2E2A]/60">
          <Link href="/" className="hover:text-[#0B5A54]">হোম</Link>
          <span className="mx-1.5">›</span>
          <Link href="/news-archive" className="hover:text-[#0B5A54]">সংবাদের আর্কাইভ</Link>
          <span className="mx-1.5">›</span>
          <span>{toBnDigits(date)}</span>
        </nav>

        <header className="space-y-1.5">
          <h1 className="text-2xl sm:text-3xl font-black text-[#1A2E2A] m-0">
            দৈনিক পত্রিকা ও এক্সাম আর্কাইভ — {toBnDigits(date)}
          </h1>
          <p className="text-sm text-[#1A2E2A]/75 m-0">
            মোট {toBnDigits(items.length)}টি যাচাই করা সারসংক্ষেপ। প্রতিটি কার্ডে মূল সূত্রের লিংক দেওয়া আছে।
          </p>
        </header>

        <section className="space-y-4">
          {items.map((item) => (
            <article
              key={String(item._id)}
              className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/60 p-5 space-y-2.5"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="bg-white border border-[#C5A880]/50 px-2.5 py-0.5 rounded-full">
                  {item.categoryBn}
                </span>
                {item.contentType && item.contentType !== 'news' && (
                  <span className="bg-amber-50 border border-amber-200 px-2.5 py-0.5 rounded-full text-amber-900">
                    {item.contentType === 'opinion' ? 'মতামত' : 'প্রবন্ধ'}
                  </span>
                )}
                <span className="text-[#1A2E2A]/65">মূল সূত্র: {item.source}</span>
              </div>
              <h2 className="text-base sm:text-lg font-black text-[#1A2E2A] m-0">{item.title}</h2>
              <p className="text-sm text-[#1A2E2A]/85 m-0 leading-relaxed">{item.summary}</p>
              {item.examTakeaway && (
                <p className="text-xs font-bold text-[#0B5A54] m-0">
                  পরীক্ষার পয়েন্ট: {item.examTakeaway}
                </p>
              )}
              {item.sourceUrl && (
                <a
                  href={item.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block text-xs font-bold text-[#0B5A54] underline"
                >
                  মূল প্রতিবেদন পড়ুন ({item.source}) ↗
                </a>
              )}
            </article>
          ))}
        </section>

        <div className="pt-3">
          <Link href="/news-archive" className="text-sm font-bold text-[#0B5A54] hover:underline">
            ← সব তারিখের সংবাদের আর্কাইভ দেখুন
          </Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
