#!/usr/bin/env node
/**
 * Seed Repeat Radar packs from the bank's py-tag export.
 *
 * Source: data/question-bank/reports/py-tag-export.jsonl (88 repeat groups)
 * Only groups with at least one PUBLISHED cross-checked occurrence become
 * packs, and the pack item is that published question. Re-running never
 * overwrites an existing pack (Joy may have edited it).
 *
 * Usage: node scripts/seed-packs.mjs [--dry-run]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const dryRun = process.argv.includes('--dry-run');

function loadEnvLocal() {
  const envPath = path.join(REPO_ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!m) continue;
    let v = m[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) v = v.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = v;
  }
}

const GROUPS = {
  english: {
    label: 'ইংরেজি',
    subjects: ['English'],
  },
  bangla: {
    label: 'বাংলা',
    subjects: ['Bangla'],
  },
  gk: {
    label: 'সাধারণ জ্ঞান',
    subjects: [
      'General Knowledge',
      'Banking & GK',
      'Bangladesh Affairs',
      'International Affairs',
      'Ethics & Governance',
    ],
  },
  math: {
    label: 'গণিত ও যুক্তি',
    subjects: ['Mathematics', 'Mental Ability & Analytical'],
  },
  science: {
    label: 'বিজ্ঞান ও আইসিটি',
    subjects: ['ICT', 'General Science', 'Geography & Environment'],
  },
};

function groupKeyFor(subject) {
  for (const [key, g] of Object.entries(GROUPS)) {
    if (g.subjects.includes(subject)) return key;
  }
  return 'gk';
}

const exportFile = path.join(REPO_ROOT, 'data', 'question-bank', 'reports', 'py-tag-export.jsonl');
if (!fs.existsSync(exportFile)) {
  console.error(`Missing ${exportFile} - unzip the question bank first.`);
  process.exit(1);
}

const entries = fs
  .readFileSync(exportFile, 'utf8')
  .split(/\r?\n/)
  .filter((l) => l.trim())
  .map((l) => JSON.parse(l));

if (!dryRun) {
  loadEnvLocal();
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI missing (set it in .env.local)');
    process.exit(1);
  }
  await mongoose.connect(process.env.MONGODB_URI);
  console.log(`Connected: ${mongoose.connection.name}`);
}

const qbSchema = new mongoose.Schema({ sourceId: String, isPublished: Boolean }, { collection: 'questionbankitems' });
const QuestionBankItem = mongoose.models.__qb || mongoose.model('__qb', qbSchema);

const packSchema = new mongoose.Schema(
  {
    slug: String,
    titleBn: String,
    titleEn: String,
    series: String,
    number: Number,
    descriptionBn: String,
    sourceIds: [String],
    groupVersionCount: Number,
    ogHeadline: String,
    publishedAt: Date,
  },
  { timestamps: true, collection: 'packs' }
);
packSchema.index({ slug: 1 }, { unique: true });
const Pack = mongoose.models.__pack || mongoose.model('__pack', packSchema);

// group repeat groups by subject family
const byGroup = {};
for (const e of entries) {
  const ids = (e.occurrences || []).map((o) => o.id).filter(Boolean);
  if (ids.length === 0) continue;

  let publishedIds = [];
  if (!dryRun) {
    const docs = await QuestionBankItem.find({ sourceId: { $in: ids }, isPublished: true })
      .select('sourceId')
      .lean();
    const set = new Set(docs.map((d) => d.sourceId));
    publishedIds = ids.filter((id) => set.has(id));
  } else {
    publishedIds = ids; // optimistic for dry-run counts
  }
  if (publishedIds.length === 0) continue;

  const key = groupKeyFor(e.subject);
  (byGroup[key] ||= []).push({
    sourceId: publishedIds[0],
    repeatCount: e.repeat_count || publishedIds.length,
  });
}

let created = 0;
let updated = 0;
const summary = [];

for (const [key, items] of Object.entries(byGroup)) {
  items.sort((a, b) => b.repeatCount - a.repeatCount);

  // chunks of 10; merge a tiny tail into the previous chunk
  const chunks = [];
  for (let i = 0; i < items.length; i += 10) chunks.push(items.slice(i, i + 10));
  if (chunks.length > 1 && chunks[chunks.length - 1].length < 4) {
    const tail = chunks.pop();
    chunks[chunks.length - 1].push(...tail);
  }

    const label = GROUPS[key]?.label || 'সাধারণ জ্ঞান';
    const bn = (n) => String(n).replace(/[0-9]/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)]);
    for (let n = 0; n < chunks.length; n++) {
      const chunk = chunks[n];
      const number = n + 1;
      const slug = `repeat-${key}-${number}`;
      const titleBn =
        number === 1
          ? `${label} — বারবার আসা প্রশ্ন`
          : `${label} — বারবার আসা প্রশ্ন (${bn(number)})`;
      const doc = {
      slug,
      titleBn,
      titleEn: `Repeat Radar: ${key} #${number}`,
      series: 'repeat',
      number,
      descriptionBn:
        'যে প্রশ্নগুলো আগে আগে পরীক্ষায় এসেছে — প্রতিটি প্রশ্নের সঙ্গে আসল পরীক্ষা ও সালের ট্যাগ আছে। উত্তর দেওয়ার পরেই সঠিক উত্তর দেখা যাবে।',
      sourceIds: chunk.map((c) => c.sourceId),
      groupVersionCount: Math.max(1, Math.ceil(chunk.length * 0.6)),
      ogHeadline: titleBn,
      publishedAt: new Date(),
    };

    summary.push(`${slug}  (${chunk.length} questions)`);
    if (dryRun) continue;

    const res = await Pack.updateOne(
      { slug },
      { $setOnInsert: doc },
      { upsert: true }
    );
    if (res.upsertedCount) created++;
    else updated++;
  }
}

console.log(`\nRepeat Radar packs${dryRun ? ' (dry run)' : ''}:`);
for (const s of summary) console.log('  ' + s);
if (!dryRun) {
  await Pack.createIndexes();
  console.log(`\nDone. created ${created}, already existed ${updated}.`);
  await mongoose.disconnect();
} else {
  console.log('\nDry run: nothing written.');
}
