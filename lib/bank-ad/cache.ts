import { unstable_cache } from 'next/cache';
import { connectDb } from '../db';
import BankAdPlanBlock from '../models/BankAdPlanBlock';
import BankAdSyllabusTopic from '../models/BankAdSyllabusTopic';

export const getCachedBankAdBlocks = unstable_cache(
  async () => {
    await connectDb();
    const docs = await BankAdPlanBlock.find({})
      .sort({ dayNumber: 1, blockIndex: 1 })
      .lean();
    return (docs as any[]).map((b) => ({
      ...b,
      _id: String(b._id),
    }));
  },
  ['bank-ad-plan-blocks-v1'],
  { revalidate: 3600 }
);

export const getCachedBankAdSyllabusTopics = unstable_cache(
  async () => {
    await connectDb();
    const docs = await BankAdSyllabusTopic.find({}).lean();
    return (docs as any[]).map((t) => ({
      ...t,
      _id: String(t._id),
    }));
  },
  ['bank-ad-syllabus-topics-v1'],
  { revalidate: 3600 }
);
