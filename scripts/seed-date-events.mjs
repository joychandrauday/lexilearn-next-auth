#!/usr/bin/env node
/**
 * Seed DateEvent documents from data/date-events.json.
 * Idempotent: upserts by {monthDay, titleBn}. Re-run after editing the JSON.
 *
 * Usage: node scripts/seed-date-events.mjs [--dry-run]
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
    let value = m[2].trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = value;
  }
}

const events = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'data', 'date-events.json'), 'utf8')
);
console.log(`Loaded ${events.length} date events from data/date-events.json`);

if (dryRun) {
  const days = new Set(events.map((e) => e.monthDay));
  console.log(`  ${days.size} distinct days, months: ${[...new Set(events.map((e) => e.monthDay.slice(0, 2)))].sort().join(', ')}`);
  console.log('Dry run: nothing written.');
  process.exit(0);
}

loadEnvLocal();
if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI missing (set it in .env.local)');
  process.exit(1);
}

const schema = new mongoose.Schema(
  {
    monthDay: String,
    titleBn: String,
    titleEn: String,
    year: Number,
    category: String,
    summaryBn: String,
    examNoteBn: String,
    topicKeys: [String],
    questionIds: [String],
    sourceName: String,
    sourceUrl: String,
    verified: Boolean,
    priority: Number,
  },
  { timestamps: true, collection: 'dateevents' }
);
schema.index({ monthDay: 1, titleBn: 1 }, { unique: true });
const DateEvent = mongoose.model('DateEvent', schema);

await mongoose.connect(process.env.MONGODB_URI);
console.log(`Connected: ${mongoose.connection.name}`);

let created = 0;
let updated = 0;
for (const e of events) {
  const res = await DateEvent.updateOne(
    { monthDay: e.monthDay, titleBn: e.titleBn },
    {
      $set: {
        titleEn: e.titleEn || '',
        year: e.year ?? null,
        category: e.category || 'national',
        summaryBn: e.summaryBn,
        examNoteBn: e.examNoteBn || '',
        topicKeys: e.topicKeys || [],
        // never overwrite admin-curated question links with the seed's empty list
        ...(e.questionIds && e.questionIds.length ? { questionIds: e.questionIds } : {}),
        sourceName: e.sourceName,
        sourceUrl: e.sourceUrl || '',
        verified: true,
        priority: e.priority ?? 50,
      },
    },
    { upsert: true }
  );
  if (res.upsertedCount) created++;
  else updated++;
}

await DateEvent.createIndexes();
const total = await DateEvent.countDocuments({ verified: true });
console.log(`Done. created ${created}, updated ${updated}; ${total} verified date events in DB.`);
await mongoose.disconnect();
