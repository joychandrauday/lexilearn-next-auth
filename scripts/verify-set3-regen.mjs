// Verify set-3 Analytical regeneration against a pre-regen snapshot:
// non-Analytical positions identical, Analytical positions = published
// practice ids, zero overlap with sets 1-2 Analytical questions.
// Usage: node scripts/verify-set3-regen.mjs <snapshot.json>
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const snapPath = process.argv[2];
if (!snapPath) { console.error('Usage: node scripts/verify-set3-regen.mjs <snapshot.json>'); process.exit(2); }
const before = JSON.parse(fs.readFileSync(path.resolve(snapPath), 'utf8'));
for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();
const QB = db.collection('questionbankitems');
const MENTAL = 'Mental Ability & Analytical';
let failures = 0;
const ok = (c, l, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${d ? '  ' + d : ''}`); if (!c) failures++; };

for (const track of ['bb-ad', 'combined-senior-officer']) {
  const slug3 = `mock-${track}-3`;
  const s3 = await db.collection('testsets').findOne({ slug: slug3 });
  const oldIds = before[slug3];
  const docs = await QB.find({ sourceId: { $in: [...new Set([...oldIds, ...s3.questionIds])] } }).toArray();
  const byId = new Map(docs.map((d) => [d.sourceId, d]));
  const mentalSlots = oldIds.map((id, i) => (byId.get(id)?.subjectCanonical === MENTAL ? i : -1)).filter((i) => i >= 0);
  const unchanged = oldIds.every((id, i) => mentalSlots.includes(i) || s3.questionIds[i] === id);
  const changedMental = mentalSlots.every((i) => s3.questionIds[i] !== oldIds[i]);
  const newDocs = mentalSlots.map((i) => byId.get(s3.questionIds[i]));
  const allPracticePublished = newDocs.every((d) => d?.isPractice === true && d?.reviewStatus === 'published' && d?.category === 'bank');
  const earlier = new Set();
  for (const n of [1, 2]) {
    const s = await db.collection('testsets').findOne({ slug: `mock-${track}-${n}` });
    for (const id of s?.questionIds || []) earlier.add(id);
  }
  const overlap = mentalSlots.filter((i) => earlier.has(s3.questionIds[i])).length;
  const dupGroups = (() => { const g = s3.questionIds.map((id) => byId.get(id)?.repeatGroupId || id); return g.length - new Set(g).size; })();
  console.log(`\n${slug3}: slots=${mentalSlots.length} usedPractice=${newDocs.map((d) => d?.sourceId).join(',')}`);
  ok(s3.questionIds.length === 100, `${slug3} length 100`);
  ok(unchanged, `${slug3} other sections unchanged (80/80 positions)`);
  ok(changedMental, `${slug3} all 20 Analytical slots replaced`);
  ok(allPracticePublished, `${slug3} Analytical slots are published bank practice`);
  ok(overlap === 0, `${slug3} Analytical overlap vs sets 1-2 = ${overlap}`);
  ok(dupGroups === 0, `${slug3} no duplicate ids/groups in set`);
}
await client.close();
console.log(failures ? `\nFAILURES: ${failures}` : '\nALL SET3 CHECKS PASSED');
process.exit(failures ? 1 : 0);
