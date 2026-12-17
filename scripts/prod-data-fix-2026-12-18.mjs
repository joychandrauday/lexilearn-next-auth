import mongoose from 'mongoose';
import fs from 'fs';
import path from 'path';
import { assertProdAccess } from './lib/prod-guard.mjs';

// One-time production data fix for the 18 Dec 2026 audit pass.
//
//   node scripts/prod-data-fix-2026-12-18.mjs           # backup only
//   node scripts/prod-data-fix-2026-12-18.mjs --apply   # backup, then fix
//
// Reads MONGODB_URI from the environment or from /tmp/opencode/prod.env (the
// file written by `vercel env pull --environment=production`). Nothing is
// written to the database until the backup files are on disk.

const apply = process.argv.includes('--apply');
const envPath = process.env.PROD_ENV_FILE || '/tmp/opencode/prod.env';

function readMongoUri() {
  if (process.env.MONGODB_URI) return process.env.MONGODB_URI;
  if (!fs.existsSync(envPath)) return null;
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    if (line.startsWith('MONGODB_URI=')) {
      return line
        .substring(line.indexOf('=') + 1)
        .trim()
        .replace(/^['"]|['"]$/g, '');
    }
  }
  return null;
}

const mongoUri = readMongoUri();
if (!mongoUri) {
  console.error('MONGODB_URI not found.');
  process.exit(1);
}

const stamp = new Date().toISOString().replace(/[:.]/g, '-');
const backupDir = path.join('/tmp/opencode/backups', stamp);

const COLLECTIONS = ['feedposts', 'aspirantitems', 'circulars'];

// Exact titles inserted by the old notebook seeder.
const STARTER_NOTE_TITLES = [
  'Causative Verbs এর ব্যবহারের নিয়ম',
  'Ubiquitous',
  'সংবিধানের গুরুত্বপূর্ণ অনুচ্ছেদসমূহ (প্রিলি স্পেশাল)',
  'Die এর সাথে বিভিন্ন Preposition এর ব্যবহার',
];

// Exact titles inserted by the old feed seeder.
const SEEDED_FEED_TITLES = [
  'সাবজাঙ্কটিভ মুড (Subjunctive Mood): বিসিএসের সবচেয়ে ট্রিকি গ্রামার রুল',
  'হাই-ফ্রিকোয়েন্সি ভোকাব রিল: Ubiquitous',
  'ব্যাংক এডি স্পেশাল MCQ: Preposition এর সূক্ষ্ম পার্থক্য',
  'ডেইলিস্টার এডিটোরিয়াল ভোকাবুলারি রিল: Profligate',
  'হাই-ফ্রিকোয়েন্সি ভোকাব রিল: Ephemeral',
];

const BB_AD_CIRCULAR = {
  titleBn: 'সহকারী পরিচালক (সাধারণ) নিয়োগ বিজ্ঞপ্তি ৯০/২০২৬',
  organisation: 'বাংলাদেশ ব্যাংক',
  category: 'bank',
  posts: 'সহকারী পরিচালক (AD - General), ১৫০টি পদ (গ্রেড ৯)',
  deadline: new Date('2026-12-27T23:59:59+06:00'),
  sourceUrl: 'https://erecruitment.bb.org.bd',
  sourceName: 'বাংলাদেশ ব্যাংক ই-রিক্রুটমেন্ট পোর্টাল',
  lastCheckedAt: new Date(),
  status: 'open',
  noteBn:
    'বিজ্ঞপ্তি নং ৯০/২০২৬ (২৬ নভেম্বর ২০২৬)। আবেদন: ৩০ নভেম্বর – ২৭ ডিসেম্বর ২০২৬। পরীক্ষার ফি ২০০ টাকা (বাংলা QR)। পেমেন্ট যাচাই ৩০ ডিসেম্বর ২০২৬ রাত ১১:৫৯ পর্যন্ত।',
};

async function main() {
  await mongoose.connect(mongoUri);
  const db = mongoose.connection.db;
  console.log(`Connected. Database name: ${db.databaseName}`);

  // 1. Backup first.
  fs.mkdirSync(backupDir, { recursive: true });
  for (const name of COLLECTIONS) {
    const docs = await db.collection(name).find({}).toArray();
    fs.writeFileSync(path.join(backupDir, `${name}.json`), JSON.stringify(docs, null, 2));
    console.log(`Backed up ${name}: ${docs.length} documents`);
  }
  console.log(`Backup directory: ${backupDir}`);

  if (!apply) {
    console.log('Backup only. Re-run with --apply to write the fixes.');
    await mongoose.disconnect();
    return;
  }

  // The backup for this run was just written, so it satisfies the guard.
  assertProdAccess({
    scriptName: 'prod-data-fix',
    mongoUri,
    collections: COLLECTIONS,
    backupPath: backupDir,
  });

  // 2. Feed: remove invented engagement, drop the fabricated milestone and
  //    replace the retired LexiLearn author brand.
  const feed = db.collection('feedposts');
  const engagement = await feed.updateMany(
    { title: { $in: SEEDED_FEED_TITLES } },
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
  const milestone = await feed.deleteMany({
    title: 'কমিউনিটি এচিভমেন্ট: তানভীর আহমেদ আজকের ডেক কমপ্লিট করেছেন!',
  });
  const renamed = await feed.updateMany(
    { 'author.name': { $regex: 'LexiLearn|লেক্সি', $options: 'i' } },
    { $set: { 'author.name': 'Owl AI Mentor' } }
  );
  console.log(
    `Feed: engagement reset ${engagement.modifiedCount}, milestone removed ${milestone.deletedCount}, author renamed ${renamed.modifiedCount}`
  );

  // 3. Notebook: remove silently seeded starter notes.
  const notes = await db.collection('aspirantitems').deleteMany({
    title: { $in: STARTER_NOTE_TITLES },
  });
  console.log(`Notebook: removed ${notes.deletedCount} seeded starter notes`);

  // 4. Circulars: add/refresh the verified BB AD circular.
  const circulars = db.collection('circulars');
  const existing = await circulars.findOne({
    organisation: BB_AD_CIRCULAR.organisation,
    titleBn: BB_AD_CIRCULAR.titleBn,
  });
  if (existing) {
    await circulars.updateOne(
      { _id: existing._id },
      { $set: { ...BB_AD_CIRCULAR, updatedAt: new Date() } }
    );
    console.log('Circulars: BB AD circular updated');
  } else {
    await circulars.insertOne({
      ...BB_AD_CIRCULAR,
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    console.log('Circulars: BB AD circular inserted');
  }

  await mongoose.disconnect();
}

main().catch(async (err) => {
  console.error(err);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
