import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { assertProdAccess } from './lib/prod-guard.mjs';

// One-time cleanup for the old feed seeder, which inserted invented engagement
// numbers (likes/bookmarks/views/votes) and a fabricated community milestone.
// Run only after a DB backup: node scripts/reset-seeded-feed-engagement.mjs

const envPath = path.resolve(process.cwd(), '.env.local');
let mongoUri = process.env.MONGODB_URI;

if (!mongoUri && fs.existsSync(envPath)) {
  const content = fs.readFileSync(envPath, 'utf8');
  for (const line of content.split('\n')) {
    if (line.startsWith('MONGODB_URI=')) {
      mongoUri = line.substring(line.indexOf('=') + 1).trim();
      break;
    }
  }
}

if (!mongoUri) {
  console.error('MONGODB_URI not found in environment or .env.local');
  process.exit(1);
}

// Exact titles inserted by the old seeder.
const SEEDED_TITLES = [
  'সাবজাঙ্কটিভ মুড (Subjunctive Mood): বিসিএসের সবচেয়ে ট্রিকি গ্রামার রুল',
  'হাই-ফ্রিকোয়েন্সি ভোকাব রিল: Ubiquitous',
  'ব্যাংক এডি স্পেশাল MCQ: Preposition এর সূক্ষ্ম পার্থক্য',
  'ডেইলিস্টার এডিটোরিয়াল ভোকাবুলারি রিল: Profligate',
  'হাই-ফ্রিকোয়েন্সি ভোকাব রিল: Ephemeral',
];

const FABRICATED_MILESTONE_TITLE =
  'কমিউনিটি এচিভমেন্ট: তানভীর আহমেদ আজকের ডেক কমপ্লিট করেছেন!';

async function main() {
  const access = assertProdAccess({
    scriptName: 'reset-seeded-feed-engagement',
    mongoUri,
    collections: ['feedposts'],
  });
  console.log(access.isProd ? `Production access confirmed (backup: ${access.backup})` : `Dev database: ${access.db}`);

  await mongoose.connect(mongoUri);
  const posts = mongoose.connection.collection('feedposts');

  const reset = await posts.updateMany(
    { title: { $in: SEEDED_TITLES } },
    {
      $set: {
        likes: 0,
        likedBy: [],
        bookmarks: 0,
        bookmarkedBy: [],
        viewsCount: 0,
        'mcqData.userVotes': {},
      },
    }
  );

  const removed = await posts.deleteMany({ title: FABRICATED_MILESTONE_TITLE });

  console.log(`Reset engagement on ${reset.modifiedCount} seeded posts.`);
  console.log(`Removed ${removed.deletedCount} fabricated community milestone post(s).`);
  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect();
  process.exit(1);
});
