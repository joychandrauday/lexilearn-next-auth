#!/usr/bin/env node
/**
 * Retag scattered LCM/HCF/divisibility items into the new math topic
 * "LCM, HCF & Divisibility" (Note 56 mapping decision, Joy approved).
 *
 * Pattern match on question text within Mathematics items whose canonical
 * topic is Number System & Arithmetic Basics, Algebra/Sets/Functions, or
 * Ratio/Proportion/Mixture. Idempotent. NOTE: re-running the bank importer
 * (topic-map based) would undo this retag — run this script after imports.
 * Regenerating taxonomy.json from topic-map would drop the new topic entry.
 *
 * Usage: node scripts/retag-lcm-hcf.mjs [--apply]   (default: dry-run print)
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const apply = process.argv.includes('--apply');

function loadEnvLocal() {
  const envPath = path.join(REPO_ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!m) continue;
    let value = m[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = value;
  }
}
loadEnvLocal();
await mongoose.connect(process.env.MONGODB_URI);

// Refresh single-importer lock (holder prefix recognised by import-topic-notes.mjs).
await mongoose.connection.db.collection('adminsettings').updateOne(
  { key: 'topicnote_import_lock' },
  { $set: { key: 'topicnote_import_lock', value: `opencode-batch5-publish:${new Date().toISOString()}` } },
  { upsert: true }
);

const col = mongoose.connection.db.collection('questionbankitems');
const PATTERN = /ল\.সা\.গু|গ\.সা\.গু|LCM|HCF|\bL\.C\.M\b|\bH\.C\.F\b|বিভাজ্য|divisib/i;
const SOURCE_TOPICS = ['Number System & Arithmetic Basics', 'Algebra, Sets & Functions', 'Ratio, Proportion & Mixture'];
const docs = await col.find({
  subjectCanonical: 'Mathematics',
  topicCanonical: { $in: SOURCE_TOPICS },
  question: PATTERN,
}).toArray();

console.log(`Candidates: ${docs.length} (apply=${apply})`);
const byTopic = {};
for (const d of docs) byTopic[d.topicCanonical] = (byTopic[d.topicCanonical] || 0) + 1;
console.log('By current topic:', JSON.stringify(byTopic));

if (!apply) {
  for (const d of docs) console.log(`  ${d.sourceId} | ${d.topicCanonical} | pub=${d.isPublished} canc=${d.cancelled} | ${String(d.question).slice(0, 90)}`);
  console.log('Dry run: nothing written. Re-run with --apply.');
  await mongoose.disconnect();
  process.exit(0);
}

const ids = docs.map((d) => d.sourceId);
const res = await col.updateMany(
  { sourceId: { $in: ids } },
  { $set: { topicCanonical: 'LCM, HCF & Divisibility', topic: 'LCM, HCF & Divisibility', topicLabelBn: 'ল.সা.গু, গ.সা.গু ও বিভাজ্যতা' } }
);
console.log(`Retagged: matched=${res.matchedCount} modified=${res.modifiedCount}`);
const check = await col.countDocuments({ topicCanonical: 'LCM, HCF & Divisibility' });
const checkPub = await col.countDocuments({ topicCanonical: 'LCM, HCF & Divisibility', isPublished: true, verified: 'cross-checked', cancelled: { $ne: true } });
console.log(`New topic now: total=${check} publishable=${checkPub}`);
await mongoose.disconnect();
