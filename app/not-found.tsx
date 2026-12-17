import Link from 'next/link';

const RECOVERY_LINKS = [
  { href: '/', label: 'হোম' },
  { href: '/prepare', label: 'প্রস্তুতি' },
  { href: '/question-bank', label: 'প্রশ্নব্যাংক' },
  { href: '/daily-10', label: 'আজকের ১০' },
  { href: '/words', label: 'শব্দভাণ্ডার' },
  { href: '/bangla/baghdhara', label: 'বাগধারা' },
  { href: '/feed', label: 'ফিড' },
];

export default function NotFound() {
  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16">
      <div className="max-w-lg w-full text-center space-y-5">
        <p className="text-6xl font-black text-primary m-0">৪০৪</p>
        <h1 className="text-2xl sm:text-3xl font-black text-ink m-0">
          পৃষ্ঠাটি পাওয়া যায়নি
        </h1>
        <p className="text-sm text-muted leading-relaxed m-0">
          লিংকটি ভুল হতে পারে অথবা পৃষ্ঠাটি সরানো হয়েছে। নিচের যেকোনো জায়গা থেকে আবার শুরু
          করুন।
        </p>
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          {RECOVERY_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="px-4 py-2 rounded-xl bg-white border border-line text-sm font-bold text-ink hover:border-primary hover:text-primary transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
