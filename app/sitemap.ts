import { MetadataRoute } from 'next';
import { addDays, todayDhaka } from '../lib/date-dhaka';
import { connectDb } from '../lib/db';
import QuestionBankItem from '../lib/models/QuestionBank';
import { publishableFilter } from '../lib/prepare/queries';
import { prepareSlugForBankCategory, subjectKeyForCanonical, topicKeyForBankRow } from '../lib/prepare/taxonomy';

export const dynamic = 'force-dynamic';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = 'https://growwithowl.com';
  const currentDate = new Date().toISOString();

  // Today pages: last 30 days + next 7 days (each date is indexable).
  const today = todayDhaka();
  const todayPages: MetadataRoute.Sitemap = [{ url: `${baseUrl}/today/archive`, priority: 0.8, changeFrequency: 'weekly' as const }];
  for (let i = -30; i <= 7; i++) {
    todayPages.push({
      url: `${baseUrl}/today/${addDays(today, i)}`,
      priority: i === 0 ? 0.95 : 0.75,
      changeFrequency: 'daily' as const,
    });
  }

  const routes = [
    { url: '', priority: 1.0, changeFrequency: 'daily' as const },
    { url: '/words', priority: 0.95, changeFrequency: 'daily' as const },
    { url: '/bangla/shobdo', priority: 0.9, changeFrequency: 'daily' as const },
    { url: '/bangla/baghdhara', priority: 0.9, changeFrequency: 'daily' as const },
    { url: '/high-frequency-333', priority: 0.9, changeFrequency: 'weekly' as const },
    { url: '/feed', priority: 0.9, changeFrequency: 'hourly' as const },
    { url: '/question-bank', priority: 0.9, changeFrequency: 'daily' as const },
    { url: '/prepare', priority: 0.95, changeFrequency: 'daily' as const },
    { url: '/prepare/bank', priority: 0.9, changeFrequency: 'weekly' as const },
    { url: '/prepare/bcs', priority: 0.9, changeFrequency: 'weekly' as const },
    { url: '/prepare/ntrca', priority: 0.85, changeFrequency: 'weekly' as const },
    { url: '/prepare/primary', priority: 0.85, changeFrequency: 'weekly' as const },
    { url: '/prepare/govt', priority: 0.8, changeFrequency: 'weekly' as const },
    { url: '/circulars', priority: 0.9, changeFrequency: 'daily' as const },
    { url: '/daily-10', priority: 0.95, changeFrequency: 'daily' as const },
    { url: '/packs', priority: 0.9, changeFrequency: 'daily' as const },
    { url: '/battle', priority: 0.85, changeFrequency: 'always' as const },
    { url: '/pomodoro', priority: 0.85, changeFrequency: 'weekly' as const },
    { url: '/planner', priority: 0.8, changeFrequency: 'weekly' as const },
    { url: '/notebook', priority: 0.8, changeFrequency: 'daily' as const },
    { url: '/panic-sheet', priority: 0.75, changeFrequency: 'weekly' as const },
    { url: '/mistakes', priority: 0.7, changeFrequency: 'weekly' as const },
    { url: '/my-words', priority: 0.7, changeFrequency: 'weekly' as const },
    { url: '/about', priority: 0.8, changeFrequency: 'monthly' as const },
    { url: '/privacy', priority: 0.5, changeFrequency: 'yearly' as const },
    { url: '/terms', priority: 0.5, changeFrequency: 'yearly' as const },
  ];

  // Prepare subject/topic pages — only combinations that actually have
  // publishable questions (honest index, no thin empty pages).
  const preparePages: MetadataRoute.Sitemap = [];
  try {
    await connectDb();
    const combos = await QuestionBankItem.aggregate([
      { $match: publishableFilter() },
      { $group: { _id: { category: '$category', subjectCanonical: '$subjectCanonical', topicCanonical: '$topicCanonical' } } },
    ]);
    const subjectUrls = new Set<string>();
    for (const c of combos as any[]) {
      const cat = prepareSlugForBankCategory(c._id.category);
      const sk = subjectKeyForCanonical(c._id.subjectCanonical);
      const tk = topicKeyForBankRow(c._id.subjectCanonical, c._id.topicCanonical);
      if (!cat || !sk || !tk) continue;
      subjectUrls.add(`${baseUrl}/prepare/${cat}/${sk}`);
      preparePages.push({
        url: `${baseUrl}/prepare/${cat}/${sk}/${tk}`,
        lastModified: currentDate,
        changeFrequency: 'weekly' as const,
        priority: 0.7,
      });
    }
    for (const url of subjectUrls) {
      preparePages.push({ url, lastModified: currentDate, changeFrequency: 'weekly' as const, priority: 0.8 });
    }
  } catch {
    // DB unavailable at generation time — static routes still served.
  }

  return [
    ...todayPages,
    ...routes.map((route) => ({
      url: `${baseUrl}${route.url}`,
      lastModified: currentDate,
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    })),
    ...preparePages,
  ];
}
