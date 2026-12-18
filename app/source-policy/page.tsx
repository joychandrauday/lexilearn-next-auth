import type { Metadata } from 'next';
import Link from 'next/link';
import JsonLd from '../../components/seo/JsonLd';
import { buildArticleSchema, buildBreadcrumbSchema } from '../../lib/seo/schema';
import Footer from '../../components/Footer';

export const metadata: Metadata = {
  title: 'তথ্যের সূত্র নীতিমালা (Source Policy)',
  description:
    'OwlPrep-এ সরকারি চাকরির সার্কুলার, দৈনিক সংবাদ সারসংক্ষেপ, নম্বর বণ্টন ও বিগত বছরের প্রশ্নের সূত্র যাচাই নীতিমালা।',
  alternates: {
    canonical: 'https://growwithowl.com/source-policy',
    languages: { 'bn-BD': 'https://growwithowl.com/source-policy', bn: 'https://growwithowl.com/source-policy' },
  },
};

export default function SourcePolicyPage() {
  const breadcrumb = buildBreadcrumbSchema([
    { name: 'হোম', url: '/' },
    { name: 'সূত্র নীতিমালা', url: '/source-policy' },
  ]);
  const article = buildArticleSchema({
    headline: 'তথ্যের সূত্র নীতিমালা (Source Policy)',
    description: 'সার্কুলার, সংবাদ ও পরীক্ষার তথ্যের মূল সূত্র যাচাই নীতিমালা।',
    url: '/source-policy',
  });

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1A2E2A]">
      <JsonLd data={[breadcrumb, article]} />
      <main className="max-w-3xl mx-auto px-4 py-10 space-y-8">
        <nav aria-label="ব্রেডক্রাম্ব" className="text-xs font-bold text-[#1A2E2A]/60">
          <Link href="/" className="hover:text-[#0B5A54]">হোম</Link>
          <span className="mx-1.5">›</span>
          <span>সূত্র নীতিমালা</span>
        </nav>

        <header className="space-y-2 border-b border-[#C5A880]/40 pb-5">
          <h1 className="text-2xl sm:text-3xl font-black text-[#1A2E2A] m-0">
            তথ্যের সূত্র নীতিমালা
          </h1>
          <p className="text-sm text-[#1A2E2A]/75 m-0 leading-relaxed">
            আমাদের প্ল্যাটফর্মে কোনো অনুমাননির্ভর তারিখ, ভুয়া পরীক্ষার ঘোষণা বা অপ্রমাণিত পরিসংখ্যান প্রকাশ করা হয় না।
          </p>
        </header>

        <section className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/50 p-5 sm:p-6 space-y-3">
          <h2 className="text-lg font-black text-[#0B5A54] m-0">
            ১. নিয়োগ সার্কুলার ও পরীক্ষার তারিখ
          </h2>
          <p className="text-sm text-[#1A2E2A]/85 m-0 leading-relaxed">
            প্রতিটি সার্কুলার কার্ড ও বিস্তারিত পেজে সরকারি বা নিয়োগকারী প্রতিষ্ঠানের মূল বিজ্ঞপ্তির লিংক এবং সর্বশেষ যাচাইয়ের তারিখ (শেষ যাচাই) উল্লেখ থাকে। আবেদনের সময়সীমা শেষ হলে সার্কুলার স্বয়ংক্রিয়ভাবে বন্ধ হিসেবে চিহ্নিত হয়।
          </p>
        </section>

        <section className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/50 p-5 sm:p-6 space-y-3">
          <h2 className="text-lg font-black text-[#0B5A54] m-0">
            ২. দৈনিক সংবাদ সারসংক্ষেপ ও মতামত লেবেলিং
          </h2>
          <p className="text-sm text-[#1A2E2A]/85 m-0 leading-relaxed">
            প্রতিটি সংবাদের মূল সূত্রের লিংক ও প্রকাশের সময় উল্লেখ থাকে। AI-সহায়তায় তৈরি সারসংক্ষেপ স্পষ্টভাবে চিহ্নিত করা হয় এবং মতামত বা প্রবন্ধ কখনোই সাধারণ সংবাদ হিসেবে দেখানো হয় না।
          </p>
        </section>

        <section className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/50 p-5 sm:p-6 space-y-3">
          <h2 className="text-lg font-black text-[#0B5A54] m-0">
            ৩. সিলেবাস ও নম্বর বণ্টন
          </h2>
          <p className="text-sm text-[#1A2E2A]/85 m-0 leading-relaxed">
            প্রতিটি পরীক্ষার ব্লুপ্রিন্ট ও নম্বর বণ্টন (BPSC, বাংলাদেশ ব্যাংক, NTRCA, DPE) অফিশিয়াল বিজ্ঞপ্তি থেকে সংকলিত এবং সংস্করণ অনুযায়ী যাচাইয়ের তারিখসহ সংরক্ষিত।
          </p>
        </section>

        <div className="flex flex-wrap gap-3 text-xs font-bold">
          <Link href="/methodology" className="text-[#0B5A54] hover:underline">প্রস্তুতি পদ্ধতি →</Link>
          <Link href="/correction-policy" className="text-[#0B5A54] hover:underline">সংশোধন নীতিমালা →</Link>
          <Link href="/circulars" className="text-[#0B5A54] hover:underline">চলমান সার্কুলার →</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
