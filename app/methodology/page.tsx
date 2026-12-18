import type { Metadata } from 'next';
import Link from 'next/link';
import JsonLd from '../../components/seo/JsonLd';
import { buildArticleSchema, buildBreadcrumbSchema } from '../../lib/seo/schema';
import Footer from '../../components/Footer';

export const metadata: Metadata = {
  title: 'প্রশ্ন যাচাই ও প্রস্তুতি পদ্ধতি (Methodology)',
  description:
    'OwlPrep-এ বিগত বছরের প্রশ্ন (PY) ট্যাগ যাচাই, স্পেসড রিপিটিশন (SM-2) এবং কনসেপ্ট ল্যাব তৈরির বৈজ্ঞানিক পদ্ধতি।',
  alternates: {
    canonical: 'https://growwithowl.com/methodology',
    languages: { 'bn-BD': 'https://growwithowl.com/methodology', bn: 'https://growwithowl.com/methodology' },
  },
};

export default function MethodologyPage() {
  const breadcrumb = buildBreadcrumbSchema([
    { name: 'হোম', url: '/' },
    { name: 'প্রস্তুতি পদ্ধতি', url: '/methodology' },
  ]);
  const article = buildArticleSchema({
    headline: 'প্রশ্ন যাচাই ও প্রস্তুতি পদ্ধতি (Methodology)',
    description:
      'OwlPrep-এ বিগত বছরের প্রশ্ন যাচাই, স্পেসড রিপিটিশন ও কনসেপ্ট ল্যাব তৈরির পদ্ধতি।',
    url: '/methodology',
  });

  return (
    <div className="min-h-screen bg-[#FAF8F3] text-[#1A2E2A]">
      <JsonLd data={[breadcrumb, article]} />
      <main className="max-w-3xl mx-auto px-4 py-10 space-y-8">
        <nav aria-label="ব্রেডক্রাম্ব" className="text-xs font-bold text-[#1A2E2A]/60">
          <Link href="/" className="hover:text-[#0B5A54]">হোম</Link>
          <span className="mx-1.5">›</span>
          <span>প্রস্তুতি পদ্ধতি</span>
        </nav>

        <header className="space-y-2 border-b border-[#C5A880]/40 pb-5">
          <h1 className="text-2xl sm:text-3xl font-black text-[#1A2E2A] m-0">
            আমাদের প্রশ্ন যাচাই ও প্রস্তুতি পদ্ধতি
          </h1>
          <p className="text-sm text-[#1A2E2A]/75 m-0 leading-relaxed">
            তথ্যনির্ভর ও স্বচ্ছ প্রস্তুতির জন্য প্রতিটি প্রশ্ন, সার্কুলার এবং কনসেপ্ট নির্দিষ্ট নীতিমালা মেনে প্রকাশ করা হয়।
          </p>
        </header>

        <section className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/50 p-5 sm:p-6 space-y-3">
          <h2 className="text-lg font-black text-[#0B5A54] m-0">
            ১. যাচাই করা বিগত বছরের প্রশ্ন (Verified PY Tag) কী?
          </h2>
          <p className="text-sm text-[#1A2E2A]/85 m-0 leading-relaxed">
            কোনো প্রশ্নের পাশে পরীক্ষার নাম ও সাল (যেমন: 36th BCS Preliminary, 2016) কেবল তখনই দেখানো হয়, যখন সেটি অন্তত দুইটি নির্ভরযোগ্য সূত্রের সাথে মিলিয়ে যাচাই করা হয় (cross-checked)। একক সূত্রের বা যাচাইহীন প্রশ্ন সরাসরি প্র্যাকটিস ট্যাগ বা অনুশীলন প্রশ্ন হিসেবে রাখা হয়, পরীক্ষার ট্যাগ হিসেবে নয়।
          </p>
        </section>

        <section className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/50 p-5 sm:p-6 space-y-3">
          <h2 className="text-lg font-black text-[#0B5A54] m-0">
            ২. স্পেসড রিপিটিশন (SM-2) ও ভুলের খাতা
          </h2>
          <p className="text-sm text-[#1A2E2A]/85 m-0 leading-relaxed">
            একবার ভুল হওয়া প্রশ্ন বা শব্দ আপনি যেন ভুলে না যান, সেজন্য SM-2 অ্যালগরিদম ব্যবহার করে নির্দিষ্ট বিরতিতে রিভিশন শিডিউল করা হয়। আপনার নোটবুক ও ভুলের খাতা সম্পূর্ণ আপনার নিয়ন্ত্রণে থাকে।
          </p>
        </section>

        <section className="bg-[#FFF9EE] rounded-2xl border border-[#C5A880]/50 p-5 sm:p-6 space-y-3">
          <h2 className="text-lg font-black text-[#0B5A54] m-0">
            ৩. কনসেপ্ট ল্যাব ও মডেল টেস্ট
          </h2>
          <p className="text-sm text-[#1A2E2A]/85 m-0 leading-relaxed">
            কনসেপ্ট ল্যাবের প্রতিটি নিয়মে উদাহরণ ও প্র্যাকটিস প্রশ্ন আলাদা রাখা হয়, যাতে উত্তর মুখস্থ না করে মূল ধারণা যাচাই করা যায়। ফুল মক টেস্টের নম্বর বণ্টন ও নেগেটিভ মার্কিং সংশ্লিষ্ট পরীক্ষার সর্বশেষ সার্কুলার অনুযায়ী নির্ধারিত।
          </p>
        </section>

        <div className="flex flex-wrap gap-3 text-xs font-bold">
          <Link href="/source-policy" className="text-[#0B5A54] hover:underline">সূত্র নীতিমালা →</Link>
          <Link href="/correction-policy" className="text-[#0B5A54] hover:underline">সংশোধন নীতিমালা →</Link>
          <Link href="/about" className="text-[#0B5A54] hover:underline">আমাদের সম্পর্কে →</Link>
        </div>
      </main>
      <Footer />
    </div>
  );
}
