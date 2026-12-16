// Read-only Batch-9 audit: taxonomy keys, existing notes, suspect QB items,
// overlap of drafts 85/86 vs published Notes 49/58 bodies.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIR = path.resolve(ROOT, '..', 'owlprep-notes-81-90-drafts-2026-12-16');
for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}
const taxonomy = JSON.parse(fs.readFileSync(path.join(ROOT, 'lib', 'prepare', 'taxonomy.json'), 'utf8'));
const CANDIDATES = {
  '81': 'global-economy-trade-development',
  '82': 'environment-climate-global-issues',
  '83': 'environment-climate-disaster',
  '84': 'education-health-everyday',
  '85': 'ethics-concepts-theories-philosophers',
  '86': 'national-symbols-awards-personalities',
  '87': 'earth-space-astronomy',
  '88': 'everyday-science-inventions-technology',
  '89': 'current-affairs-recent-events',
  '90': 'analogy-classification',
};
for (const [n, k] of Object.entries(CANDIDATES)) {
  const t = taxonomy.topics.find((x) => x.key === k);
  console.log(`note ${n} key=${k}: ${t ? t.subjectKey + ' | ' + t.labelBn : 'MISSING IN TAXONOMY'}`);
}

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();
const notes = await db.collection('topicnotes').find({ topicKey: { $in: Object.values(CANDIDATES) } }).toArray();
console.log(`\nexisting notes for batch9 topics: ${notes.length}`);
for (const n of notes) console.log(`  ${n.topicKey} cat=${n.categorySlug} status=${n.status}`);

const QB = db.collection('questionbankitems');
async function findItems(label, filter) {
  const docs = await QB.find(filter).limit(8).toArray();
  console.log(`\n== ${label} (${docs.length}) ==`);
  for (const d of docs) {
    console.log(`  [${d.sourceId}] exam=${d.exam} year=${d.year} verified=${d.verified} published=${d.isPublished} cancelled=${d.cancelled}`);
    console.log(`    Q: ${String(d.question).slice(0, 200)}`);
    console.log(`    opts: ${JSON.stringify(d.options)} idx=${d.answerIndex} correct=${d.correctAnswer}`);
  }
}
await findItems('84 Down syndrome (13th NTRCA College 2016)', { exam: /13th NTRCA/i, $or: [{ question: /Down|ডাউন সিনড্রোম/i }, { options: /Down|ডাউন/i }] });
await findItems('85 Hegel quote item', { $or: [{ question: /হেগেল|Hegel/i }, { options: /হেগেল|Hegel/i }] });

// Overlap: draft 85 vs DB note 49 body; draft 86 vs DB note 58 body (line-level).
function normLines(text) {
  return new Set(String(text || '').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter((l) => l.length > 12));
}
async function overlap(label, draftFile, topicKey) {
  const raw = fs.readFileSync(path.join(DIR, draftFile), 'utf8');
  const doc = await db.collection('topicnotes').findOne({ topicKey, categorySlug: null });
  const draftLines = normLines(raw);
  const dbLines = normLines(doc?.noteBn || '');
  const shared = [...draftLines].filter((l) => dbLines.has(l));
  console.log(`\n${label}: draftLines=${draftLines.size} dbLines=${dbLines.size} shared=${shared.length} (${draftLines.size ? Math.round((shared.length / draftLines.size) * 100) : 0}% of draft)`);
  for (const l of shared.slice(0, 6)) console.log(`  SHARED: ${l.slice(0, 140)}`);
}
await overlap('85 vs Note49 (good-governance-concepts-principles)', 'owlprep-note-85-ethics-concepts-theories-philosophers-draft-2026-12-16.md', 'good-governance-concepts-principles');
await overlap('86 vs Note58 (sports-awards-books-personalities-general-knowledge)', 'owlprep-note-86-national-symbols-awards-personalities-draft-2026-12-16.md', 'sports-awards-books-personalities-general-knowledge');
await client.close();
console.log('\nDONE');
