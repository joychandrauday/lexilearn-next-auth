import Link from 'next/link';
import Image from 'next/image';
import { Facebook, Globe, Mail } from 'lucide-react';
import { siteConfig } from '../lib/config/site';
import NewsletterSignup from './newsletter/NewsletterSignup';

const COLUMNS: Array<{ title: string; links: Array<{ href: string; label: string }> }> = [
  {
    title: 'প্রস্তুতি',
    links: [
      { href: '/prepare/bcs', label: 'বিসিএস সিলেবাস' },
      { href: '/prepare/bb-ad', label: 'বাংলাদেশ ব্যাংক AD' },
      { href: '/prepare/combined-bank', label: 'সমন্বিত ৮ ব্যাংক' },
      { href: '/prepare/ntrca', label: 'এনটিআরসিএ' },
      { href: '/prepare/primary', label: 'প্রাথমিক শিক্ষক' },
      { href: '/prepare/govt', label: 'সরকারি চাকরি' },
      { href: '/prepare/bcs/mock', label: 'বিসিএস মক টেস্ট' },
      { href: '/prepare/bb-ad/mock', label: 'BB AD মক টেস্ট' },
    ],
  },
  {
    title: 'অনুশীলন ও টপিক',
    links: [
      { href: '/live', label: 'আজকের পরীক্ষা (লাইভ)' },
      { href: '/daily-10', label: 'আজকের ১০' },
      { href: '/papers', label: 'বিগত বছরের প্রশ্নপত্র' },
      { href: '/question-bank', label: 'প্রশ্নব্যাংক' },
      { href: '/concept-lab', label: 'কনসেপ্ট ল্যাব' },
      { href: '/math', label: 'গণিত স্টুডিও' },
      { href: '/packs', label: 'রিপিট রাডার প্যাক' },
      { href: '/prepare/bcs/english-grammar', label: 'বিসিএস ইংরেজি টপিক' },
      { href: '/prepare/bank/math', label: 'ব্যাংক গণিত টপিক' },
      { href: '/words', label: 'শব্দভাণ্ডার' },
      { href: '/bangla/shobdo', label: 'বাংলা শব্দের উৎস' },
    ],
  },
  {
    title: 'টুলস',
    links: [
      { href: '/today', label: 'আজকের দিন' },
      { href: '/focus-writing', label: 'ফোকাস রাইটিং' },
      { href: '/focus-writing/weekly', label: 'সাপ্তাহিক লিখিত অনুশীলন' },
      { href: '/translation', label: 'অনুবাদ স্টুডিও' },
      { href: '/pomodoro', label: 'পোমোডোরো' },
      { href: '/battle', label: '১ vs ১ ব্যাটল' },
      { href: '/planner', label: 'স্টাডি প্ল্যানার' },
      { href: '/notebook', label: 'নোটবুক' },
      { href: '/mistakes', label: 'ভুলের খাতা' },
    ],
  },
  {
    title: 'তথ্য ও নীতিমালা',
    links: [
      { href: '/circulars', label: 'সার্কুলার' },
      { href: '/news-archive', label: 'সংবাদের আর্কাইভ' },
      { href: '/editorial-quiz', label: 'সম্পাদকীয় কুইজ' },
      { href: '/methodology', label: 'প্রস্তুতি পদ্ধতি' },
      { href: '/source-policy', label: 'সূত্র নীতিমালা' },
      { href: '/correction-policy', label: 'সংশোধন নীতিমালা' },
      { href: '/about', label: 'আমাদের সম্পর্কে' },
      { href: '/privacy', label: 'প্রাইভেসি নীতি' },
      { href: '/terms', label: 'ব্যবহারের শর্তাবলি' },
    ],
  },
];

export default function Footer() {
  return (
    <footer className="border-t border-gray-200 bg-white">
      {/* Footer top: newsletter */}
      <section className="border-b border-[#E7DFD0] bg-[#FBF7EF]">
        <div className="mx-auto flex max-w-6xl flex-col justify-between gap-5 px-4 py-8 md:flex-row md:items-center">
          <div className="max-w-xl">
            <p className="m-0 text-[11px] font-black uppercase tracking-wider text-[#0F766E]">
              নিউজলেটার
            </p>
            <h2 className="m-0 mt-1 text-lg font-black text-gray-900 sm:text-xl">
              নতুন নোট, প্রশ্ন ও সার্কুলার আপডেট সবার আগে পান
            </h2>
            <p className="m-0 mt-1 text-xs leading-relaxed text-gray-500">
              সপ্তাহে একবার, কোনো স্প্যাম নয়। যেকোনো সময় আনসাবস্ক্রাইব করতে পারবেন।
            </p>
          </div>
          <div className="w-full md:max-w-sm">
            <NewsletterSignup />
          </div>
        </div>
      </section>

      <div className="max-w-6xl mx-auto px-4 py-12">
        <div className="grid grid-cols-2 md:grid-cols-6 gap-8">
          <div className="col-span-2">
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/iconflat.png"
                alt="OwlPrep লোগো"
                width={36}
                height={36}
                className="object-contain"
              />
              <span className="font-black text-gray-900 text-xl tracking-tight">
                {siteConfig.name}
              </span>
            </Link>
            <p className="text-sm text-gray-500 mt-3 leading-relaxed max-w-xs">
              {siteConfig.subTagline} — বিগত বছরের যাচাই করা প্রশ্ন, ছোট রিভিশন সেশন আর Owl AI।
            </p>
            <p className="text-xs font-bold text-gray-600 mt-2">
              {siteConfig.parentBrand}-এর একটি পণ্য
            </p>
            <div className="flex items-center gap-2 mt-4">
              <a
                href={siteConfig.creator.facebookUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ফেসবুক পেজ"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-700 hover:bg-emerald-600 hover:text-white transition"
              >
                <Facebook className="w-4 h-4" />
              </a>
              <a
                href={`mailto:${siteConfig.links.supportEmail}`}
                aria-label="ইমেইল"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-700 hover:bg-emerald-600 hover:text-white transition"
              >
                <Mail className="w-4 h-4" />
              </a>
              <a
                href={siteConfig.links.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ওয়েবসাইট"
                className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-emerald-50 border border-emerald-100 text-emerald-700 hover:bg-emerald-600 hover:text-white transition"
              >
                <Globe className="w-4 h-4" />
              </a>
            </div>
          </div>

          {COLUMNS.map((col) => (
            <nav key={col.title} aria-label={col.title}>
              <h3 className="text-xs font-black uppercase tracking-wider text-emerald-700 m-0 mb-3">
                {col.title}
              </h3>
              <ul className="list-none p-0 m-0 space-y-2">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link
                      href={l.href}
                      prefetch={false}
                      className="text-sm font-bold text-gray-600 hover:text-emerald-700 hover:translate-x-0.5 inline-block transition-all"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>

        <div className="border-t border-gray-100 mt-10 pt-5 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-600">
          <span>
            © {new Date().getFullYear()} {siteConfig.name} by {siteConfig.parentBrand} — সর্বস্বত্ব সংরক্ষিত।
          </span>
          <span className="flex items-center gap-4">
            <Link href="/privacy" className="font-bold text-gray-500 hover:text-emerald-700">প্রাইভেসি</Link>
            <Link href="/terms" className="font-bold text-gray-500 hover:text-emerald-700">শর্তাবলি</Link>
            <a
              href={`mailto:${siteConfig.links.supportEmail}`}
              className="font-bold text-gray-500 hover:text-emerald-700"
            >
              {siteConfig.links.supportEmail}
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
