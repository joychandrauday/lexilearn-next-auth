#!/usr/bin/env node
/**
 * Compute CategoryTopic frequency rows from the live question bank.
 *
 * Publishable only: cross-checked, non-cancelled, non-stale previous-year
 * questions, plus editorially published practice questions (reviewStatus
 * 'published'). Formula (mirrors lib/prepare/frequency.ts):
 *   frequencyScore = avgPerPaper*2 + coverage*10
 *                    + min(repeatGroups, 20)*0.25 + recencyShare*2
 * coverage = papersContaining/totalPapers; recencyShare = share of the
 * topic's questions within the category's latest 5 years.
 * Priority by percentile within category+subject (top 25% high,
 * next 40% regular, rest occasional).
 *
 * Idempotent upserts into categorytopics. Prints a reconciliation table.
 *
 * Usage:
 *   node scripts/compute-category-topics.mjs            # write
 *   node scripts/compute-category-topics.mjs --dry-run  # read-only report
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const dryRun = process.argv.includes('--dry-run');

const taxonomy = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'lib', 'prepare', 'taxonomy.json'), 'utf8'));
const subjectKeyByCanonical = new Map(taxonomy.subjects.map((s) => [s.canonical, s.key]));
const topicKeyByPair = new Map(taxonomy.topics.map((t) => [`${t.subjectKey}\n${t.canonical}`, t.key]));
const CATEGORY_SLUG = { bcs: 'bcs', bank: 'bank', ntrca: 'ntrca', primary: 'primary', 'psc-noncadre': 'govt' };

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

await mongoose.connect(process.env.MONGODB_URI);
console.log(`Connected: ${mongoose.connection.name}${dryRun ? ' (dry run — read only)' : ''}`);

const QB = mongoose.models.QuestionBankItem ||
  mongoose.model('QuestionBankItem', new mongoose.Schema({}, { collection: 'questionbankitems', strict: false }));

const docs = await QB.find(
  {
    cancelled: { $ne: true },
    stale: { $ne: true },
    $or: [
      { isPublished: true, verified: 'cross-checked' },
      { isPractice: true, reviewStatus: 'published' },
    ],
    sourceId: { $ne: null },
  },
  { sourceId: 1, category: 1, exam: 1, year: 1, repeatGroupId: 1, subjectCanonical: 1, topicCanonical: 1 }
).lean();

console.log(`Publishable questions read: ${docs.length}`);

const rows = [];
let unmapped = 0;
for (const d of docs) {
  const categorySlug = CATEGORY_SLUG[d.category];
  const subjectKey = subjectKeyByCanonical.get(d.subjectCanonical);
  const topicKey = subjectKey ? topicKeyByPair.get(`${subjectKey}\n${d.topicCanonical}`) : null;
  if (!categorySlug || !subjectKey || !topicKey) {
    unmapped += 1;
    continue;
  }
  rows.push({
    categorySlug,
    subjectKey,
    topicKey,
    exam: d.exam || '',
    year: typeof d.year === 'number' ? d.year : null,
    repeatGroupId: d.repeatGroupId || null,
  });
}
if (unmapped) console.warn(`  skipped ${unmapped} questions without a taxonomy mapping`);

// --- Same formula as lib/prepare/frequency.ts ---
function paperKey(r) { return `${r.exam}|${r.year ?? '?'}`; }
const byCategory = new Map();
for (const r of rows) {
  if (!byCategory.has(r.categorySlug)) byCategory.set(r.categorySlug, []);
  byCategory.get(r.categorySlug).push(r);
}
const computed = [];
for (const [categorySlug, catRows] of byCategory) {
  const totalPapers = new Set(catRows.map(paperKey)).size || 1;
  const maxYear = Math.max(0, ...catRows.map((r) => r.year || 0));
  const groupSizes = new Map();
  for (const r of catRows) if (r.repeatGroupId) groupSizes.set(r.repeatGroupId, (groupSizes.get(r.repeatGroupId) || 0) + 1);
  const repeatedGroups = new Set([...groupSizes.entries()].filter(([, n]) => n >= 2).map(([g]) => g));
  const byTopic = new Map();
  for (const r of catRows) {
    const id = `${r.subjectKey}\n${r.topicKey}`;
    if (!byTopic.has(id)) byTopic.set(id, []);
    byTopic.get(id).push(r);
  }
  const list = [];
  for (const topicRows of byTopic.values()) {
    const first = topicRows[0];
    const papersContaining = new Set(topicRows.map(paperKey)).size;
    const coverage = papersContaining / totalPapers;
    const avgPerPaper = topicRows.length / totalPapers;
    const repeatCount = new Set(topicRows.map((r) => r.repeatGroupId).filter((g) => g && repeatedGroups.has(g))).size;
    const recencyShare = topicRows.filter((r) => (r.year || 0) >= maxYear - 4).length / topicRows.length;
    const frequencyScore = Math.round((avgPerPaper * 2 + coverage * 10 + Math.min(repeatCount, 20) * 0.25 + recencyShare * 2) * 100) / 100;
    list.push({
      categorySlug,
      subjectKey: first.subjectKey,
      topicKey: first.topicKey,
      questionCount: topicRows.length,
      papersContaining,
      totalPapers,
      avgPerPaper: Math.round(avgPerPaper * 100) / 100,
      repeatCount,
      frequencyScore,
      priority: 'occasional',
      isCurated: false,
      computedAt: new Date(),
    });
  }
  const bySubject = new Map();
  for (const c of list) {
    if (!bySubject.has(c.subjectKey)) bySubject.set(c.subjectKey, []);
    bySubject.get(c.subjectKey).push(c);
  }
  for (const subjList of bySubject.values()) {
    const sorted = [...subjList].sort((a, b) => b.frequencyScore - a.frequencyScore);
    sorted.forEach((c, i) => {
      const pct = sorted.length <= 1 ? 1 : i / sorted.length;
      c.priority = pct < 0.25 ? 'high' : pct < 0.65 ? 'regular' : 'occasional';
    });
  }
  computed.push(...list);
}

// --- Reconciliation table ---
console.log(`\nReconciliation${dryRun ? ' (dry run)' : ''}:`);
let accounted = 0;
for (const cat of ['bank', 'bcs', 'ntrca', 'primary', 'govt']) {
  const catRows = computed.filter((c) => c.categorySlug === cat);
  const qCount = catRows.reduce((s, c) => s + c.questionCount, 0);
  accounted += qCount;
  const papers = catRows[0]?.totalPapers ?? 0;
  const top = [...catRows].sort((a, b) => b.frequencyScore - a.frequencyScore)[0];
  console.log(`  ${cat.padEnd(8)} topics ${String(catRows.length).padStart(3)}  questions ${String(qCount).padStart(5)}  papers ${papers}${top ? `  top: ${top.topicKey} (score ${top.frequencyScore}, ${top.questionCount}q/${top.papersContaining}p)` : ''}`);
}
console.log(`  total accounted ${accounted} of ${rows.length} mapped (${docs.length} publishable read, ${unmapped} unmapped)`);

if (dryRun) {
  console.log('\nDry run: nothing written.');
  await mongoose.disconnect();
  process.exit(0);
}

const CategoryTopic = mongoose.models.CategoryTopic ||
  mongoose.model('CategoryTopic', new mongoose.Schema({
    categorySlug: String, topicKey: String, subjectKey: String, questionCount: Number,
    papersContaining: Number, totalPapers: Number, avgPerPaper: Number, repeatCount: Number,
    frequencyScore: Number, priority: String, isCurated: Boolean, computedAt: Date,
  }, { timestamps: true, collection: 'categorytopics' }));

const ops = computed.map((doc) => ({
  updateOne: {
    filter: { categorySlug: doc.categorySlug, topicKey: doc.topicKey },
    update: { $set: doc },
    upsert: true,
  },
}));
for (let i = 0; i < ops.length; i += 500) {
  await CategoryTopic.bulkWrite(ops.slice(i, i + 500), { ordered: false });
}
await CategoryTopic.createIndexes();
console.log(`\nWrote ${computed.length} category-topic rows. Re-running changes nothing (idempotent).`);
await mongoose.disconnect();
