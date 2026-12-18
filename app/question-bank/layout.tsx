import type { Metadata } from 'next';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema, buildItemListSchema } from '../../lib/seo/schema';
import { buildCanonicalAlternates, buildOgMetadata } from '../../lib/seo/metadata';

export const metadata: Metadata = {
  title: 'বিগত বছরের প্রশ্নব্যাংক ও রিপিট ইনডেক্স',
  description:
    'বিসিএস, ব্যাংক, প্রাইমারি ও এনটিআরসিএর বিগত বছরের প্রশ্ন — টপিক, পরীক্ষা ও সাল অনুযায়ী ফিল্টার করে প্র্যাকটিস করুন, আসল পরীক্ষার ট্যাগসহ।',
  alternates: buildCanonicalAlternates('/question-bank'),
  openGraph: buildOgMetadata({
    title: 'বিগত বছরের প্রশ্নব্যাংক ও রিপিট ইনডেক্স',
    description:
      'বিসিএস, ব্যাংক, প্রাইমারি ও এনটিআরসিএর বিগত বছরের প্রশ্ন — টপিক, পরীক্ষা ও সাল অনুযায়ী ফিল্টার করে প্র্যাকটিস করুন।',
    path: '/question-bank',
    badge: 'প্রশ্নব্যাংক',
  }),
};

export default function QuestionBankLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <JsonLd
        data={[
          buildBreadcrumbSchema([
            { name: 'হোম', url: '/' },
            { name: 'প্রশ্নব্যাংক', url: '/question-bank' },
          ]),
          buildItemListSchema({
            name: 'বিগত বছরের প্রশ্নব্যাংক বিষয়সমূহ',
            url: '/question-bank',
            items: [
              { name: 'ইংরেজি ভাষা ও সাহিত্য', url: '/question-bank?subject=english' },
              { name: 'বাংলা ভাষা ও সাহিত্য', url: '/question-bank?subject=bangla' },
              { name: 'বাংলাদেশ বিষয়াবলী', url: '/question-bank?subject=bangladesh' },
              { name: 'আন্তর্জাতিক বিষয়াবলী', url: '/question-bank?subject=international' },
              { name: 'ব্যাংকিং ও অর্থনীতি', url: '/question-bank?subject=banking' },
              { name: 'গাণিতিক যুক্তি ও মানসিক দক্ষতা', url: '/question-bank?subject=math' },
            ],
          }),
        ]}
      />
      {children}
    </>
  );
}
