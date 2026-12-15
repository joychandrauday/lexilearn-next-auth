import Link from 'next/link';
import Image from 'next/image';
import { siteConfig } from '../lib/config/site';
import { toBnDigits } from '../lib/bn-digits';

const LINKS = [
  { href: '/today', label: 'আজকের দিন' },
  { href: '/daily-10', label: 'আজকের ১০' },
  { href: '/question-bank', label: 'প্রশ্নব্যাংক' },
  { href: '/circulars', label: 'সার্কুলার' },
  { href: '/login', label: 'লগইন' },
];

export default function Footer() {
  return (
    <footer className="border-t border-gray-200 bg-white">
      <div className="max-w-6xl mx-auto px-4 py-10">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-6">
          <div>
            <Link href="/" className="flex items-center gap-2.5">
              <Image
                src="/iconflat.png"
                alt="OwlPrep লোগো"
                width={32}
                height={32}
                className="object-contain"
              />
              <span className="font-black text-gray-900 text-lg tracking-tight">
                {siteConfig.name}
              </span>
            </Link>
            <p className="text-sm text-gray-500 mt-2 mb-0">
              বিসিএস আর ব্যাংক চাকরির প্রস্তুতি
            </p>
          </div>

          <nav aria-label="ফুটার লিংক" className="flex flex-wrap items-center gap-x-5 gap-y-2">
            {LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="text-sm font-bold text-gray-600 hover:text-emerald-700"
              >
                {l.label}
              </Link>
            ))}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-6 text-xs">
          <a
            href={siteConfig.creator.facebookUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-gray-500 hover:text-emerald-700"
          >
            ফেসবুক পেজ
          </a>
          <a
            href={`mailto:${siteConfig.links.supportEmail}`}
            className="font-bold text-gray-500 hover:text-emerald-700"
          >
            {siteConfig.links.supportEmail}
          </a>
        </div>

        <div className="border-t border-gray-100 mt-6 pt-4 text-xs text-gray-400">
          {`© ${toBnDigits(new Date().getFullYear())} ${siteConfig.name} by ${siteConfig.parentBrand} — সর্বস্বত্ব সংরক্ষিত।`}
        </div>
      </div>
    </footer>
  );
}
