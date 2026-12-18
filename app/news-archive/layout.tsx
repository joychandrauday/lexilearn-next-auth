import type { Metadata } from 'next';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema } from '../../lib/seo/schema';

export const metadata: Metadata = {
  title: 'দৈনিক পত্রিকা ও এক্সাম আর্কাইভ',
  description:
    'প্রথম আলো ও জাতীয় দৈনিক থেকে সংগৃহীত বিসিএস ও ব্যাংক পরীক্ষার সাম্প্রতিক সংবাদ সারসংক্ষেপ, মূল প্রতিবেদনের লিংক ও এক্সাম টেকঅ্যাওয়ে।',
  alternates: {
    canonical: 'https://growwithowl.com/news-archive',
    languages: { 'bn-BD': 'https://growwithowl.com/news-archive', bn: 'https://growwithowl.com/news-archive' },
  },
};

export default function NewsArchiveLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'হোম', url: '/' },
          { name: 'দৈনিক পত্রিকা ও এক্সাম আর্কাইভ', url: '/news-archive' },
        ])}
      />
      {children}
    </>
  );
}
