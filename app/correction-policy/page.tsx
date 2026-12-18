import type { Metadata } from 'next';
import Link from 'next/link';
import JsonLd from '../../components/seo/JsonLd';
import { buildArticleSchema, buildBreadcrumbSchema } from '../../lib/seo/schema';
import Footer from '../../components/Footer';
import { siteConfig } from '../../lib/config/site';

export const metadata: Metadata = {
  title: 'ভুল সংশোধন ও আপডেট নীতিমালা (Correction Policy)',
  description:
    'OwlPrep-এ প্রশ্ন, উত্তর, ব্যাখ্যা বা সার্কুলার তথ্যের ভুল রিপোর্ট এবং সংশোধন প্রক্রিয়ার স্বচ্ছ নীতিমালা।',
  alternates: {
    canonical: 'https://growwithowl.com/correction-policy',
    languages: { 'bn-BD': 'https://growwithowl.com/correction-policy', bn: 'https://growwithowl.com/correction-policy' },
  },
};

export default function CorrectionPolicyPage() {
  const breadcrumb = buildBreadcrumbSchema([
    { name: 'হোম', url: '/' },
    { name: 'সংশোধন নীতিমালা', url: '/correction-policy' },
  ]);
  const article = buildArticleSchema({
    headline: 'ভুল সংশোধন ও আপডেট নীতিমালা (Correction Policy)',
    description: 'প্রশ্ন ও তথ্যের ভুল রিপোর্ট ও সংশোধন প্রক্রিয়া।',
    url: '/correction-policy',
  });

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1A2E2A]">
      <JsonLd data={[breadcrumb, article]} />
      <main className="max-w-3xl mx-auto px-4 py-10 space-y-8">
        <nav aria-label="ব্রেডক্রাম্ব" className="text-xs font-bold text-[#1A2E2A]/60">
          <Link href="/" className="hover:text-[#0B5A54]">হোম</Link>
          <span className="mx-1.5">›</span>
          <span>সংশোধন নীতিমালা</span>
        </nav>

        <header className="space-y-2 border-b border-[#C5A880]/40 pb-5">
          <h1 className="text-2xl sm:text-3xl font-black text-[#1A2E2A] m-0">
            ভুল সংশোধন ও আপডেট নীতিমালা
          </h1>
          <p className="text-sm text-[#1A2E2A]/75 m-0 leading-relaxed">
            শিক্ষামূলক তথ্যে নির্ভুলতা সর্বোচ্চ অগ্রাধিকার। কোনো ভুল বা অসঙ্গতি নজরে এলে আমরা দ্রুত যাচাই করে সংশোধন করি।
          </p>
        </header>

        <section className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/50 p-5 sm:p-6 space-y-3">
          <h2 className="text-lg font-black text-[#0B5A54] m-0">
            ১. কীভাবে ভুল রিপোর্ট করবেন?
          </h2>
          <p className="text-sm text-[#1A2E2A]/85 m-0 leading-relaxed">
            কোনো প্রশ্নের উত্তর, ব্যাখ্যা, পরীক্ষার সাল বা সার্কুলারের তারিখে অসঙ্গতি দেখলে মূল সূত্র বা স্ক্রিনশটসহ ইমেইল করুন:{' '}
            <a href={`mailto:${siteConfig.links.supportEmail}`} className="font-bold text-[#0B5A54] underline">
              {siteConfig.links.supportEmail}
            </a>
            ।
          </p>
        </section>

        <section className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/50 p-5 sm:p-6 space-y-3">
          <h2 className="text-lg font-black text-[#0B5A54] m-0">
            ২. যাচাই ও সংশোধনের সময়সীমা
          </h2>
          <p className="text-sm text-[#1A2E2A]/85 m-0 leading-relaxed">
            রিপোর্ট পাওয়ার পর বিষয়টি মূল সরকারি উত্তরপত্র বা নির্ভরযোগ্য রেফারেন্সের সাথে মিলিয়ে দেখা হয়। প্রমাণিত হলে ডাটাবেস ও পাবলিক পেজ ২৪–৪৮ ঘণ্টার মধ্যে হালনাগাদ করা হয় এবং প্রয়োজনীয় ক্ষেত্রে বাতিল হওয়া প্রশ্ন প্রকাশনা থেকে সরানো হয়।
          </p>
        </section>

        <div className="flex flex-wrap gap-3 text-xs font-bold">
          <Link href="/methodology" className="text-[#0B5A54] hover:underline">প্রস্তুতি পদ্ধতি →</Link>
          <Link href="/source-policy" className="text-[#0B5A54] hover:underline">সূত্র নীতিমালা →</Link>
          <Link href="/about" className="text-[#0B5A54] hover:underline">আমাদের সম্পর্কে →</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
