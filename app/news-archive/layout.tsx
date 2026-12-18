import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'দৈনিক পত্রিকা ও এক্সাম আর্কাইভ',
  description:
    'প্রথম আলো ও জাতীয় দৈনিক থেকে সংগৃহীত বিসিএস ও ব্যাংক পরীক্ষার সাম্প্রতিক সংবাদ সারসংক্ষেপ, মূল প্রতিবেদনের লিংক ও এক্সাম টেকঅ্যাওয়ে।',
  alternates: { canonical: '/news-archive' },
};

export default function NewsArchiveLayout({ children }: { children: React.ReactNode }) {
  return children;
}
