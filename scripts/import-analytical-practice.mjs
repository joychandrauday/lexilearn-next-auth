#!/usr/bin/env node
/**
 * Import Joy's Analytical practice questions into the editorial review queue.
 *
 * Target state per item (QuestionBankItem):
 *   isPractice=true, reviewStatus='draft' (review queue — invisible to users
 *   and to publishable pools until Joy approves + publishes), verified=
 *   'unverified', isPublished=false, exam='' / year=null / examTags=[]
 *   (practice questions NEVER carry a PY/exam tag).
 *
 * Input: JSON array or JSONL, one object per question:
 *   { question, options[4], answerIndex|correctIndex|correctAnswer,
 *     explanationBn|explanation, topic|topicCanonical|topicKey, difficulty? }
 * Validation mirrors lib/prepare/editorial.ts validatePracticeInput:
 * exactly 4 unique options and a valid correct index are hard requirements;
 * missing Bangla explanation / unknown topic import as flagged drafts
 * (they block publish, not queue entry).
 *
 * Usage:
 *   node scripts/import-analytical-practice.mjs <file> --dry-run
 *   node scripts/import-analytical-practice.mjs <file>            # writes drafts
 * Idempotent by sourceId (practice-analytical-joy-NNN unless file provides one).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const fileArg = process.argv.find((a) => !a.startsWith('--') && a !== process.argv[0] && a !== process.argv[1]);
const dryRun = process.argv.includes('--dry-run');
if (!fileArg) { console.error('Usage: node scripts/import-analytical-practice.mjs <file.json|jsonl> [--dry-run]'); process.exit(2); }
const filePath = path.resolve(fileArg);
if (!fs.existsSync(filePath)) { console.error(`Input file not found: ${filePath}`); process.exit(2); }

for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}

const taxonomy = JSON.parse(fs.readFileSync(path.join(ROOT, 'lib', 'prepare', 'taxonomy.json'), 'utf8'));
const mentalTopics = taxonomy.topics.filter((t) => t.subjectKey === 'mental-ability');
const mentalSubject = taxonomy.subjects.find((s) => s.key === 'mental-ability');

function findTopic(raw) {
  if (!raw) return null;
  const v = String(raw).trim();
  return mentalTopics.find((t) => t.key === v || t.canonical === v || t.labelBn === v) || null;
}

const rawText = fs.readFileSync(filePath, 'utf8').replace(/^\uFEFF/, '');
let items;
try {
  items = filePath.endsWith('.jsonl')
    ? rawText.split(/\r?\n/).filter((l) => l.trim()).map((l) => JSON.parse(l))
    : JSON.parse(rawText);
} catch (e) { console.error('Parse error:', e.message); process.exit(2); }
if (!Array.isArray(items)) { console.error('Input must be a JSON array or JSONL'); process.exit(2); }
console.log(`Input: ${filePath} (${items.length} items) mode=${dryRun ? 'dry-run' : 'write'}`);

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const QB = client.db().collection('questionbankitems');

let inserted = 0, skippedExisting = 0, rejected = 0;
const flagged = [];
for (let i = 0; i < items.length; i++) {
  const it = items[i];
  const n = String(i + 1).padStart(3, '0');
  const sourceId = it.sourceId || `practice-analytical-joy-${n}`;
  const options = Array.isArray(it.options) ? it.options.map((o) => String(o).trim()) : [];
  let answerIndex = Number.isInteger(it.answerIndex) ? it.answerIndex
    : Number.isInteger(it.correctIndex) ? it.correctIndex
    : options.indexOf(it.correctAnswer);
  const errors = [];
  if (!String(it.question || '').trim()) errors.push('missing question');
  if (options.length !== 4) errors.push(`options=${options.length} (need 4)`);
  if (new Set(options).size !== options.length) errors.push('duplicate options');
  if (!Number.isInteger(answerIndex) || answerIndex < 0 || answerIndex > 3) errors.push('invalid correct index');
  if (errors.length) { console.log(`  REJECT #${i + 1} ${sourceId}: ${errors.join('; ')}`); rejected++; continue; }

  const topic = findTopic(it.topicKey || it.topicCanonical || it.topic);
  const explanationBn = String(it.explanationBn || it.explanation || '').trim();
  const warnings = [];
  if (!explanationBn) warnings.push('no Bangla explanation (blocks publish)');
  if (!topic) warnings.push(`unknown mental-ability topic "${it.topicKey || it.topicCanonical || it.topic || ''}" (blocks publish until tagged)`);
  const difficulty = ['easy', 'medium', 'hard'].includes(it.difficulty) ? it.difficulty : 'medium';
  if (warnings.length) flagged.push({ sourceId, warnings });

  const existing = await QB.findOne({ sourceId }, { projection: { _id: 1 } });
  if (existing) { console.log(`  SKIP existing ${sourceId}`); skippedExisting++; continue; }

  const doc = {
    sourceId,
    category: 'bank',
    exam: '', year: null, examTags: [],
    verified: 'unverified', isPublished: false, cancelled: false, stale: false,
    answerIndex, correctAnswer: options[answerIndex],
    sourceName: 'Joy analytical practice import', sourceUrl: '',
    repeatGroupId: null, repeatKind: null,
    subjectCanonical: 'Mental Ability & Analytical',
    subjectLabelBn: mentalSubject?.labelBn || '',
    subjectRaw: 'Mental Ability & Analytical',
    topicCanonical: topic?.canonical || String(it.topicCanonical || it.topic || ''),
    topicLabelBn: topic?.labelBn || '',
    topicRaw: String(it.topic || it.topicCanonical || ''),
    confidence: '',
    isPractice: true, reviewStatus: 'draft',
    explanationBn, explanation: explanationBn,
    question: String(it.question).trim(), options,
    subject: 'general',
    topic: topic?.canonical || String(it.topicCanonical || it.topic || ''),
    difficulty, repeatCount: 1, repeatLevel: 'standard',
    dateEventIds: [], solvedCount: 0, correctCount: 0, mnemonic: '',
    createdAt: new Date(), updatedAt: new Date(),
  };
  if (dryRun) { console.log(`  WOULD INSERT ${sourceId} topic=${doc.topicCanonical || '(none)'}${warnings.length ? ' ⚠ ' + warnings.join('; ') : ''}`); }
  else { await QB.insertOne(doc); console.log(`  INSERTED ${sourceId}${warnings.length ? ' ⚠ ' + warnings.join('; ') : ''}`); }
  inserted++;
}

console.log(`\nDone: inserted=${inserted} skippedExisting=${skippedExisting} rejected=${rejected} flagged=${flagged.length}`);
for (const f of flagged) console.log(`  FLAG ${f.sourceId}: ${f.warnings.join('; ')}`);
await client.close();
process.exit(rejected && inserted === 0 && skippedExisting === 0 ? 1 : 0);
