#!/usr/bin/env node
/**
 * Import Joy's previous-year question bank into MongoDB.
 *
 * Source layout (data/question-bank/, unzipped from
 * owlprep-question-bank-YYYY-MM-DD.zip):
 *   bcs/ primary/ ntrca/ psc-noncadre/ bank/   one JSONL per paper
 *   reports/topic-map.jsonl                    canonical subject/topic per id
 *   reports/repeats.jsonl                      exact/variant repeat groups
 *
 * Rules (§4.0 of the OwlPrep upgrade brief):
 *  - idempotent upsert by sourceId (re-running updates, never duplicates)
 *  - cross-checked -> publishable; single-source -> hidden by default;
 *    unverified -> never published; answer_index:-1 -> cancelled, hidden
 *  - never translate or "clean up" question text
 *  - reconcile to the known counts and fail loudly on mismatch
 *
 * Usage:
 *   node scripts/import-question-bank.mjs                 # import
 *   node scripts/import-question-bank.mjs --dry-run       # validate + report only
 *   node scripts/import-question-bank.mjs --dir <path>    # alternate bank dir
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

// ---------------------------------------------------------------------------
// Expected bank totals (README.md / §4.0, verified 15 Dec 2026)
// ---------------------------------------------------------------------------
const EXPECTED = {
  total: 5927,
  byCategory: { bcs: 2052, primary: 955, ntrca: 1174, 'psc-noncadre': 455, bank: 1291 },
  verified: { 'cross-checked': 5426, 'single-source': 436, unverified: 65 },
  cancelled: 33,
};

const CATEGORY_DIRS = ['bcs', 'primary', 'ntrca', 'psc-noncadre', 'bank'];
const VERIFIED = new Set(['cross-checked', 'single-source', 'unverified']);

// ---------------------------------------------------------------------------
// Taxonomy (kept in sync with lib/question-bank-taxonomy.ts)
// ---------------------------------------------------------------------------
const SUBJECT_LABEL_BN = {
  Bangla: 'বাংলা',
  English: 'ইংরেজি',
  Mathematics: 'গণিত',
  'Mental Ability & Analytical': 'মেধা ও বিশ্লেষণী দক্ষতা',
  'Bangladesh Affairs': 'বাংলাদেশ বিষয়াবলি',
  'International Affairs': 'আন্তর্জাতিক বিষয়াবলি',
  'General Knowledge': 'সাধারণ জ্ঞান',
  'Banking & GK': 'ব্যাংকিং ও সাধারণ জ্ঞান',
  ICT: 'তথ্য ও যোগাযোগ প্রযুক্তি',
  'General Science': 'সাধারণ বিজ্ঞান',
  'Geography & Environment': 'ভূগোল ও পরিবেশ',
  'Ethics & Governance': 'নৈতিকতা ও সুশাসন',
};

const SITE_SUBJECT_BY_CANONICAL = {
  Bangla: 'bangla',
  English: 'english',
  Mathematics: 'math',
  'Mental Ability & Analytical': 'math',
  'Bangladesh Affairs': 'bangladesh',
  'International Affairs': 'international',
  'General Knowledge': 'general',
  'Banking & GK': 'banking',
  ICT: 'science_it',
  'General Science': 'science_it',
  'Geography & Environment': 'general',
  'Ethics & Governance': 'bangladesh',
};

// Bangla topic labels live in lib/question-bank-topics.json so the UI and the
// importer stay in sync.
const TOPIC_LABEL_BN = JSON.parse(
  fs.readFileSync(path.join(REPO_ROOT, 'lib', 'question-bank-topics.json'), 'utf8')
);

// ---------------------------------------------------------------------------
// Args
// ---------------------------------------------------------------------------
const argv = process.argv.slice(2);
const dryRun = argv.includes('--dry-run');
const dirFlag = argv.indexOf('--dir');
const bankDir = path.resolve(
  REPO_ROOT,
  dirFlag >= 0 && argv[dirFlag + 1] ? argv[dirFlag + 1] : 'data/question-bank'
);

// ---------------------------------------------------------------------------
// Env
// ---------------------------------------------------------------------------
function loadEnvLocal() {
  const envPath = path.join(REPO_ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!m) continue;
    let value = m[2].trim();
    // `vercel env pull` quotes values containing special characters.
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    if (!process.env[m[1]]) process.env[m[1]] = value;
  }
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------
function readJsonl(file) {
  const out = [];
  const text = fs.readFileSync(file, 'utf8');
  text.split(/\r?\n/).forEach((line, i) => {
    if (!line.trim()) return;
    try {
      out.push({ __line: i + 1, ...JSON.parse(line) });
    } catch (err) {
      throw new Error(`${path.relative(REPO_ROOT, file)}:${i + 1}: invalid JSON (${err.message})`);
    }
  });
  return out;
}

function listJsonl(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.jsonl'))
    .map((f) => path.join(dir, f))
    .sort();
}

function repeatLevelFor(count) {
  if (count >= 5) return 'super_high';
  if (count >= 3) return 'frequent';
  return 'standard';
}

// ---------------------------------------------------------------------------
// Load bank
// ---------------------------------------------------------------------------
if (!fs.existsSync(bankDir)) {
  console.error(`Bank directory not found: ${bankDir}`);
  process.exit(1);
}

// Canonical taxonomy per question id
const topicMap = new Map();
const topicMapFile = path.join(bankDir, 'reports', 'topic-map.jsonl');
if (fs.existsSync(topicMapFile)) {
  for (const row of readJsonl(topicMapFile)) {
    topicMap.set(row.id, { subject: row.subject, topic: row.topic, confidence: row.confidence });
  }
} else {
  console.warn('reports/topic-map.jsonl missing - falling back to raw subject/topic');
}

// Repeat groups
const repeatByQuestionId = new Map();
const repeatGroups = new Map();
const repeatsFile = path.join(bankDir, 'reports', 'repeats.jsonl');
if (fs.existsSync(repeatsFile)) {
  for (const row of readJsonl(repeatsFile)) {
    if (!['exact', 'variant'].includes(row.type)) continue; // candidate/rejected never publish
    const occurrences = (row.occurrences || []).filter((o) => o && o.id);
    if (occurrences.length < 2) continue;
    const ids = occurrences.map((o) => o.id).sort();
    const groupId = crypto.createHash('sha1').update(ids.join('|')).digest('hex').slice(0, 16);
    repeatGroups.set(groupId, { kind: row.type, occurrences });
    for (const o of occurrences) {
      repeatByQuestionId.set(o.id, { groupId, kind: row.type, occurrences });
    }
  }
} else {
  console.warn('reports/repeats.jsonl missing - no repeat groups attached');
}

// ---------------------------------------------------------------------------
// Parse + validate
// ---------------------------------------------------------------------------
const errors = [];
const seenIds = new Map();
const docs = [];

for (const category of CATEGORY_DIRS) {
  for (const file of listJsonl(path.join(bankDir, category))) {
    const rel = path.relative(REPO_ROOT, file);
    for (const row of readJsonl(file)) {
      const where = `${rel}:${row.__line}`;
      let rowOk = true;
      const fail = (msg) => {
        rowOk = false;
        errors.push(`${where}: ${msg}`);
      };

      if (!row.id || typeof row.id !== 'string') {
        fail('missing id');
        continue;
      }
      if (seenIds.has(row.id)) {
        fail(`duplicate id "${row.id}" (also ${seenIds.get(row.id)})`);
        continue;
      }
      seenIds.set(row.id, where);

      if (!row.question || typeof row.question !== 'string') fail('missing question');
      if (!Array.isArray(row.options) || row.options.length < 2) fail('options must be an array of length >= 2');
      if (!Number.isInteger(row.answer_index)) fail('answer_index must be an integer');
      else if (row.answer_index !== -1 && (row.answer_index < 0 || row.answer_index >= row.options.length))
        fail(`answer_index ${row.answer_index} out of range for ${row.options.length} options`);
      if (!VERIFIED.has(row.verified)) fail(`invalid verified "${row.verified}"`);
      if (!Number.isInteger(row.year)) fail(`year must be an integer (got ${JSON.stringify(row.year)})`);
      if (!row.exam || typeof row.exam !== 'string') fail('missing exam');
      if (!row.subject || typeof row.subject !== 'string') fail('missing subject');
      if (!row.topic || typeof row.topic !== 'string') fail('missing topic');

      if (!rowOk) continue; // never build a document from an invalid row

      const tm = topicMap.get(row.id);
      const subjectCanonical = tm?.subject || row.subject;
      const topicCanonical = tm?.topic || row.topic;
      const siteSubject = SITE_SUBJECT_BY_CANONICAL[subjectCanonical] || 'general';

      const cancelled = row.answer_index === -1;
      const isPublished = row.verified === 'cross-checked' && !cancelled;

      const repeat = repeatByQuestionId.get(row.id);
      let examTags;
      if (repeat) {
        // PY rule: only cross-checked occurrences may show an exam + year tag.
        // Variants are still the same group, but the tag line never claims an
        // unverified paper.
        examTags = [
          ...new Set(
            repeat.occurrences
              .filter((o) => o.verified === 'cross-checked')
              .map((o) => (o.year ? `${o.exam} (${o.year})` : o.exam))
          ),
        ];
        if (examTags.length === 0) examTags = [row.year ? `${row.exam} (${row.year})` : row.exam];
      } else {
        examTags = [row.year ? `${row.exam} (${row.year})` : row.exam];
      }
      const repeatCount = repeat ? repeat.occurrences.length : 1;

      docs.push({
        sourceId: row.id,
        category,
        exam: row.exam,
        year: row.year,
        verified: row.verified,
        answerIndex: row.answer_index,
        sourceName: row.source_name || '',
        sourceUrl: row.source_url || '',
        isPublished,
        cancelled,
        stale: false,
        repeatGroupId: repeat ? repeat.groupId : null,
        repeatKind: repeat ? repeat.kind : null,
        subjectCanonical,
        subjectLabelBn: SUBJECT_LABEL_BN[subjectCanonical] || subjectCanonical,
        subjectRaw: row.subject,
        topicCanonical,
        topicLabelBn: TOPIC_LABEL_BN[topicCanonical] || topicCanonical,
        topicRaw: row.topic,
        confidence: tm?.confidence || '',
        dateEventIds: [],
        question: row.question,
        options: row.options,
        correctAnswer: cancelled ? '' : row.options[row.answer_index],
        explanation: '',
        subject: siteSubject,
        topic: topicCanonical,
        examTags,
        repeatCount,
        repeatLevel: repeatLevelFor(repeatCount),
        difficulty: 'medium',
      });
    }
  }
}

// ---------------------------------------------------------------------------
// Reconcile counts before touching the DB
// ---------------------------------------------------------------------------
const actual = {
  total: docs.length,
  byCategory: {},
  verified: { 'cross-checked': 0, 'single-source': 0, unverified: 0 },
  cancelled: 0,
  published: 0,
};
for (const cat of CATEGORY_DIRS) actual.byCategory[cat] = 0;
for (const d of docs) {
  actual.byCategory[d.category] = (actual.byCategory[d.category] || 0) + 1;
  actual.verified[d.verified] = (actual.verified[d.verified] || 0) + 1;
  if (d.cancelled) actual.cancelled += 1;
  if (d.isPublished) actual.published += 1;
}

function printTable() {
  console.log(`\nQuestion bank import${dryRun ? ' (dry run)' : ''} - ${path.relative(REPO_ROOT, bankDir)}`);
  console.log(`  total          ${actual.total}  (expected ${EXPECTED.total})`);
  for (const cat of CATEGORY_DIRS) {
    console.log(
      `  ${cat.padEnd(14)} ${actual.byCategory[cat]}  (expected ${EXPECTED.byCategory[cat]})`
    );
  }
  console.log(
    `  cross-checked  ${actual.verified['cross-checked']}  (expected ${EXPECTED.verified['cross-checked']})`
  );
  console.log(
    `  single-source  ${actual.verified['single-source']}  (expected ${EXPECTED.verified['single-source']})`
  );
  console.log(
    `  unverified     ${actual.verified.unverified}  (expected ${EXPECTED.verified.unverified})`
  );
  console.log(`  cancelled      ${actual.cancelled}  (expected ${EXPECTED.cancelled})`);
  console.log(`  published      ${actual.published}  (cross-checked minus cancelled)`);
  console.log(`  repeat groups  ${repeatGroups.size} attached`);
}

printTable();

if (errors.length > 0) {
  console.error(`\n${errors.length} validation error(s):`);
  for (const e of errors.slice(0, 20)) console.error('  ' + e);
  process.exit(1);
}

const mismatches = [];
if (actual.total !== EXPECTED.total) mismatches.push(`total ${actual.total} != ${EXPECTED.total}`);
for (const cat of CATEGORY_DIRS) {
  if (actual.byCategory[cat] !== EXPECTED.byCategory[cat])
    mismatches.push(`${cat} ${actual.byCategory[cat]} != ${EXPECTED.byCategory[cat]}`);
}
for (const [k, v] of Object.entries(EXPECTED.verified)) {
  if (actual.verified[k] !== v) mismatches.push(`verified ${k} ${actual.verified[k]} != ${v}`);
}
if (actual.cancelled !== EXPECTED.cancelled) mismatches.push(`cancelled ${actual.cancelled} != ${EXPECTED.cancelled}`);

if (mismatches.length > 0) {
  console.error('\nReconciliation failed:');
  for (const m of mismatches) console.error('  ' + m);
  process.exit(1);
}
console.log('\nReconciliation OK.');

if (dryRun) {
  console.log('Dry run: nothing written to MongoDB.');
  process.exit(0);
}

// ---------------------------------------------------------------------------
// Write
// ---------------------------------------------------------------------------
loadEnvLocal();
if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI missing (set it in .env.local)');
  process.exit(1);
}

const schema = new mongoose.Schema(
  {
    sourceId: String,
    category: String,
    exam: String,
    year: Number,
    verified: String,
    answerIndex: Number,
    sourceName: String,
    sourceUrl: String,
    isPublished: Boolean,
    cancelled: Boolean,
    stale: Boolean,
    repeatGroupId: String,
    repeatKind: String,
    subjectCanonical: String,
    subjectLabelBn: String,
    subjectRaw: String,
    topicCanonical: String,
    topicLabelBn: String,
    topicRaw: String,
    confidence: String,
    dateEventIds: [String],
    question: String,
    options: [String],
    correctAnswer: String,
    explanation: String,
    subject: String,
    topic: String,
    examTags: [String],
    repeatCount: Number,
    repeatLevel: String,
    difficulty: String,
    solvedCount: Number,
    correctCount: Number,
    mnemonic: String,
  },
  { timestamps: true, collection: 'questionbankitems' }
);
schema.index({ sourceId: 1 }, { unique: true, sparse: true });
schema.index({ category: 1, subject: 1, topic: 1 });
schema.index({ exam: 1, year: 1 });
schema.index({ verified: 1 });
const QuestionBankItem = mongoose.model('QuestionBankItem', schema);

await mongoose.connect(process.env.MONGODB_URI);
console.log(`\nConnected: ${mongoose.connection.name}`);

const BATCH = 500;
let upserts = 0;
for (let i = 0; i < docs.length; i += BATCH) {
  const batch = docs.slice(i, i + BATCH);
  const ops = batch.map((doc) => ({
    updateOne: {
      filter: { sourceId: doc.sourceId },
      update: { $set: doc },
      upsert: true,
    },
  }));
  const res = await QuestionBankItem.bulkWrite(ops, { ordered: false });
  upserts += (res.upsertedCount || 0) + (res.modifiedCount || 0) + (res.matchedCount || 0);
  process.stdout.write(`\r  upserted ${Math.min(i + BATCH, docs.length)}/${docs.length}`);
}
console.log();

// Mark questions that disappeared from the bank as stale (never delete: the
// bank only grows and Joy may re-add a paper).
const importedIds = docs.map((d) => d.sourceId);
const staleRes = await QuestionBankItem.updateMany(
  { sourceId: { $nin: importedIds, $ne: null } },
  { $set: { stale: true } }
);
if (staleRes.modifiedCount) console.log(`  marked ${staleRes.modifiedCount} stale`);

await QuestionBankItem.createIndexes();
console.log('  indexes ensured');

const finalCount = await QuestionBankItem.countDocuments({ sourceId: { $ne: null } });
const publishedCount = await QuestionBankItem.countDocuments({ isPublished: true });
console.log(`\nDone. ${finalCount} bank questions in MongoDB, ${publishedCount} published.`);
await mongoose.disconnect();
