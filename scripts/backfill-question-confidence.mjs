#!/usr/bin/env node
/**
 * Backfill QuestionBankItem.confidence from the bank's topic map.
 *
 * The importer now stores confidence for new imports; this script sets it on
 * already-imported rows by sourceId (idempotent). Confidence drives the
 * editorial gate: topics containing low-confidence tags need human review
 * before their notes can be published.
 *
 * Usage:
 *   node scripts/backfill-question-confidence.mjs [--dry-run] [--bank-dir <path>]
 * Default bank dir: data/question-bank, else a sibling owlprep-question-bank dir.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const dryRun = argv.includes('--dry-run');

function findBankDir() {
  const flag = argv.indexOf('--bank-dir');
  if (flag >= 0 && argv[flag + 1]) return path.resolve(REPO_ROOT, argv[flag + 1]);
  const primary = path.join(REPO_ROOT, 'data', 'question-bank');
  if (fs.existsSync(path.join(primary, 'reports', 'topic-map.jsonl'))) return primary;
  const parent = path.resolve(REPO_ROOT, '..');
  for (const entry of fs.readdirSync(parent)) {
    const candidate = path.join(parent, entry, 'question-bank');
    if (fs.existsSync(path.join(candidate, 'reports', 'topic-map.jsonl'))) return candidate;
  }
  throw new Error('topic-map.jsonl not found. Pass --bank-dir <path>.');
}

const bankDir = findBankDir();
const rows = [];
for (const line of fs.readFileSync(path.join(bankDir, 'reports', 'topic-map.jsonl'), 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue;
  const row = JSON.parse(line);
  if (row.id && row.confidence) rows.push({ id: row.id, confidence: String(row.confidence) });
}
const counts = {};
for (const r of rows) counts[r.confidence] = (counts[r.confidence] || 0) + 1;
console.log(`Topic map: ${rows.length} rows — ${JSON.stringify(counts)}`);

if (dryRun) {
  console.log('Dry run: nothing written.');
  process.exit(0);
}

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
if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI missing (set it in .env.local)');
  process.exit(1);
}

const QB = mongoose.models.QuestionBankItem ||
  mongoose.model('QuestionBankItem', new mongoose.Schema({ sourceId: String, confidence: String }, { collection: 'questionbankitems', strict: false }));

await mongoose.connect(process.env.MONGODB_URI);
console.log(`Connected: ${mongoose.connection.name}`);

let matched = 0;
let modified = 0;
for (let i = 0; i < rows.length; i += 500) {
  const ops = rows.slice(i, i + 500).map((r) => ({
    updateOne: { filter: { sourceId: r.id }, update: { $set: { confidence: r.confidence } } },
  }));
  const res = await QB.bulkWrite(ops, { ordered: false });
  matched += res.matchedCount || 0;
  modified += res.modifiedCount || 0;
}
const inDb = await QB.aggregate([{ $group: { _id: '$confidence', n: { $sum: 1 } } }]);
console.log(`Matched ${matched}/${rows.length} docs, modified ${modified} this run.`);
console.log('DB confidence distribution:', JSON.stringify(Object.fromEntries(inDb.map((d) => [d._id || '(empty)', d.n]))));
await mongoose.disconnect();
console.log('Done. Re-running changes nothing (idempotent).');
