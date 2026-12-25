import { unstable_cache } from 'next/cache';
import { connectDb } from './db';
import FocusTopic from './models/FocusTopic';

export const getCachedFocusTopics = unstable_cache(
  async () => {
    await connectDb();
    const docs = await FocusTopic.find({})
      .select('topicNumber title titleBn language category targetExams quotation introduction indicators prospects')
      .sort({ topicNumber: 1 })
      .lean();
    return (docs as any[]).map((t) => ({
      _id: String(t._id),
      topicNumber: t.topicNumber,
      title: t.title,
      titleBn: t.titleBn || '',
      language: t.language,
      category: t.category,
      targetExams: t.targetExams || ['BB_AD', 'COMBINED_SO'],
      quotation: t.quotation,
      introduction: t.introduction,
      indicators: t.indicators || [],
      prospects: t.prospects || [],
    }));
  },
  ['focus-writing-topics-v1'],
  { revalidate: 3600 }
);
