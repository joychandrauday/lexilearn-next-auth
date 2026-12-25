import type { Metadata } from 'next';
import Daily10Client, { type Daily10InitialData } from '../../components/Daily10/Daily10Client';
import JsonLd from '../../components/seo/JsonLd';
import { buildBreadcrumbSchema } from '../../lib/seo/schema';
import { buildCanonicalAlternates, buildOgMetadata } from '../../lib/seo/metadata';
import {
  DAILY_10_THEME,
  getChallengeQuestions,
  getOrCreateDailyChallenge,
} from '../../lib/daily-10';
import { todayDhaka } from '../../lib/date-dhaka';

export const revalidate = 300;

export const metadata: Metadata = {
  title: 'আজকের ১০ — প্রতিদিন ১০টা বিগত বছরের প্রশ্ন',
  description:
    'প্রতিদিন সবার জন্য একই ১০টা প্রশ্ন — বিগত বছরের প্রশ্নব্যাংক থেকে বাংলা, ইংরেজি, সাধারণ জ্ঞান, গণিত ও যুক্তি। স্কোর, স্ট্রিক আর লিডারবোর্ডসহ।',
  alternates: buildCanonicalAlternates('/daily-10'),
  openGraph: buildOgMetadata({
    title: 'আজকের ১০ — প্রতিদিন ১০টা বিগত বছরের প্রশ্ন',
    description:
      'সবার জন্য একই ১০টা প্রশ্ন, প্রতিদিন। স্কোর দিন, স্ট্রিক রাখুন, লিডারবোর্ডে উঠুন।',
    path: '/daily-10',
    badge: 'আজকের ১০',
  }),
};

async function loadInitialDaily10(): Promise<Daily10InitialData | undefined> {
  try {
    const date = todayDhaka();
    const [challenge, questions] = await Promise.all([
      getOrCreateDailyChallenge(date),
      getChallengeQuestions(date),
    ]);
    if (!questions || questions.length === 0) return undefined;
    return {
      date,
      theme: (challenge as any)?.theme || DAILY_10_THEME,
      questions,
    };
  } catch {
    return undefined;
  }
}

export default async function Daily10Page() {
  const initialData = await loadInitialDaily10();

  return (
    <>
      <JsonLd
        data={buildBreadcrumbSchema([
          { name: 'হোম', url: '/' },
          { name: 'আজকের ১০', url: '/daily-10' },
        ])}
      />
      <Daily10Client initialData={initialData} />
    </>
  );
}
