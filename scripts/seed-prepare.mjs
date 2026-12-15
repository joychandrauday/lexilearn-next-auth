#!/usr/bin/env node
/**
 * Seed prepare foundation data: categories, tracks, versioned blueprints,
 * subjects/topics (lib/prepare/taxonomy.json) and draft TopicNotes linking
 * existing assets (baghdhara, shobdo, Barron/idioms).
 *
 * Idempotent upserts. Blueprint rules enforced before any write:
 * subject marks/questions must sum to totals; a current blueprint requires
 * sourceUrl + lastCheckedAt (no source = not published).
 *
 * Usage:
 *   node scripts/seed-prepare.mjs            # write
 *   node scripts/seed-prepare.mjs --dry-run  # validate + print only
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const dryRun = process.argv.includes('--dry-run');

const taxonomy = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'lib', 'prepare', 'taxonomy.json'), 'utf8'));
const seedData = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'lib', 'prepare', 'seed-data.json'), 'utf8'));

// --- Validation first (same rules as lib/prepare/blueprints.ts) ---
const errors = [];
for (const b of seedData.blueprints) {
  const marks = b.subjects.reduce((s, x) => s + x.marks, 0);
  const questions = b.subjects.reduce((s, x) => s + x.questionCount, 0);
  if (marks !== b.totalMarks) errors.push(`${b.trackSlug} v${b.version}: marks ${marks} != ${b.totalMarks}`);
  if (questions !== b.totalQuestions) errors.push(`${b.trackSlug} v${b.version}: questions ${questions} != ${b.totalQuestions}`);
  if (b.isCurrent && !b.sourceUrl) errors.push(`${b.trackSlug} v${b.version}: isCurrent without sourceUrl`);
  if (b.isCurrent && !b.lastCheckedAt) errors.push(`${b.trackSlug} v${b.version}: isCurrent without lastCheckedAt`);
  const track = seedData.tracks.find((t) => t.slug === b.trackSlug);
  if (!track) errors.push(`${b.trackSlug}: blueprint without matching track`);
  if (track && track.categorySlug !== b.categorySlug) errors.push(`${b.trackSlug}: category mismatch`);
}
const subjectKeys = new Set(taxonomy.subjects.map((s) => s.key));
for (const b of seedData.blueprints) {
  for (const s of b.subjects) {
    // Written blueprints may carry non-taxonomy sections (e.g. post-related subject).
    if (b.kind !== 'written' && !subjectKeys.has(s.subjectKey)) errors.push(`${b.trackSlug}: unknown subjectKey ${s.subjectKey}`);
    for (const k of s.topicSubjectKeys || []) {
      if (!subjectKeys.has(k)) errors.push(`${b.trackSlug}: unknown topicSubjectKey ${k}`);
    }
  }
}
console.log(`Prepare seed${dryRun ? ' (dry run)' : ''}: ${seedData.categories.length} categories, ${seedData.tracks.length} tracks, ${seedData.blueprints.length} blueprints, ${taxonomy.subjects.length} subjects, ${taxonomy.topics.length} topics.`);
if (errors.length) {
  console.error('\nValidation FAILED:');
  for (const e of errors) console.error('  ' + e);
  process.exit(1);
}
console.log('Validation OK (marks/questions sums, sources, subject keys).');
if (dryRun) {
  console.log('Dry run: nothing written to MongoDB.');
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

function model(name, collection, schemaDef) {
  return mongoose.models[name] || mongoose.model(name, new mongoose.Schema(schemaDef, { timestamps: true, collection }));
}

const ExamCategory = model('ExamCategory', 'examcategories', { slug: String, labelBn: String, labelEn: String, order: Number });
const ExamTrack = model('ExamTrack', 'examtracks', { categorySlug: String, slug: String, labelBn: String });
const Blueprint = model('Blueprint', 'blueprints', {
  trackSlug: String, categorySlug: String, version: Number, effectiveFrom: Date,
  totalMarks: Number, totalQuestions: Number, durationMinutes: Number, negativeMark: Number,
  passMark: Number, subjects: [], sourceName: String, sourceUrl: String, sourceNoteBn: String,
  lastCheckedAt: Date, isCurrent: Boolean,
});
const PrepareSubject = model('PrepareSubject', 'preparesubjects', { key: String, slug: String, canonical: String, labelBn: String, labelEn: String, order: Number });
const PrepareTopic = model('PrepareTopic', 'preparetopics', { key: String, slug: String, canonical: String, labelBn: String, labelEn: String, subjectKey: String, order: Number });
const TopicNote = model('TopicNote', 'topicnotes', { topicKey: String, categorySlug: { type: String, default: null }, noteBn: String, tricks: [String], traps: [String], linkedResources: [], status: String });

await mongoose.connect(process.env.MONGODB_URI);
console.log(`Connected: ${mongoose.connection.name}`);

async function upsertMany(Model, docs, filterOf) {
  const ops = docs.map((doc) => ({
    updateOne: { filter: filterOf(doc), update: { $set: doc }, upsert: true },
  }));
  if (ops.length) await Model.bulkWrite(ops, { ordered: false });
  return docs.length;
}

await upsertMany(ExamCategory, seedData.categories, (d) => ({ slug: d.slug }));
console.log(`  categories: ${seedData.categories.length}`);
await upsertMany(ExamTrack, seedData.tracks, (d) => ({ slug: d.slug }));
console.log(`  tracks: ${seedData.tracks.length}`);

// Subjects & topics from generated taxonomy.
await upsertMany(
  PrepareSubject,
  taxonomy.subjects.map((s) => ({ key: s.key, slug: s.key, canonical: s.canonical, labelBn: s.labelBn, labelEn: s.canonical, order: s.order })),
  (d) => ({ key: d.key })
);
console.log(`  subjects: ${taxonomy.subjects.length}`);
await upsertMany(
  PrepareTopic,
  taxonomy.topics.map((t) => ({ key: t.key, slug: t.slug, canonical: t.canonical, labelBn: t.labelBn, labelEn: t.canonical, subjectKey: t.subjectKey, order: t.order })),
  (d) => ({ key: d.key })
);
console.log(`  topics: ${taxonomy.topics.length}`);

// Blueprints: exactly one current per track.
for (const b of seedData.blueprints) {
  if (b.isCurrent) {
    await Blueprint.updateMany({ trackSlug: b.trackSlug, version: { $ne: b.version } }, { $set: { isCurrent: false } });
  }
  await Blueprint.updateOne(
    { trackSlug: b.trackSlug, version: b.version },
    {
      $set: {
        kind: b.kind || 'mcq',
        categorySlug: b.categorySlug,
        effectiveFrom: b.effectiveFrom ? new Date(b.effectiveFrom) : null,
        totalMarks: b.totalMarks,
        totalQuestions: b.totalQuestions,
        durationMinutes: b.durationMinutes,
        negativeMark: b.negativeMark,
        passMark: b.passMark ?? null,
        subjects: b.subjects,
        sourceName: b.sourceName,
        sourceUrl: b.sourceUrl,
        sourceNoteBn: b.sourceNoteBn || '',
        lastCheckedAt: new Date(b.lastCheckedAt),
        isCurrent: Boolean(b.isCurrent),
      },
    },
    { upsert: true }
  );
}
console.log(`  blueprints: ${seedData.blueprints.length}`);

// Draft TopicNotes linking existing assets (resources only; notes stay draft
// until a human writes + publishes them — no fabricated note text).
for (const link of seedData.assetLinks || []) {
  await TopicNote.updateOne(
    { topicKey: link.topicKey, categorySlug: null },
    { $set: { linkedResources: link.resources }, $setOnInsert: { noteBn: '', tricks: [], traps: [], status: 'draft' } },
    { upsert: true }
  );
}
console.log(`  asset-linked draft notes: ${(seedData.assetLinks || []).length}`);

await Promise.all([
  ExamCategory.createIndexes(), ExamTrack.createIndexes(), Blueprint.createIndexes(),
  PrepareSubject.createIndexes(), PrepareTopic.createIndexes(), TopicNote.createIndexes(),
]);
console.log('\nDone. Re-running this script changes nothing (idempotent upserts).');
await mongoose.disconnect();
