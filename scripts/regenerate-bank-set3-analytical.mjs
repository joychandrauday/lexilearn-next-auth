#!/usr/bin/env node
/**
 * Regenerate ONLY the Analytical (Mental Ability) section of Bank AD / Senior
 * Officer mock set 3 so it has zero reuse of sets 1-2 questions.
 *
 * Slice-1 shortfall: bank Mental Ability PY pool has 41 unique questions vs
 * 60 needed for 3 disjoint sets (set 3 reused 19). Joy's 25 practice
 * questions close the gap: set 3's 20 Analytical slots are replaced in place
 * by 20 published practice questions (seeded by set slug), all other
 * sections keep their exact stored questions/order.
 *
 * Preconditions (fail-closed):
 *  - >=20 PUBLISHED practice questions, category=bank,
 *    subjectCanonical='Mental Ability & Analytical' (Joy approval =
 *    reviewStatus 'published' via the editorial queue).
 *  - Zero attempts on the two set-3 docs unless --force (stability:
 *    a set everyone knows must not silently change under taken attempts).
 *
 * Usage:
 *   node scripts/regenerate-bank-set3-analytical.mjs            # dry-run report
 *   node scripts/regenerate-bank-set3-analytical.mjs --apply    # write
 *   node scripts/regenerate-bank-set3-analytical.mjs --apply --force
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const apply = process.argv.includes('--apply');
const force = process.argv.includes('--force');
const TARGETS = [
  { slug: 'mock-bb-ad-3', trackSlug: 'bb-ad' },
  { slug: 'mock-combined-senior-officer-3', trackSlug: 'combined-senior-officer' },
];
const MENTAL = 'Mental Ability & Analytical';
const PICKS = 20;

for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}
function hashSeed(value) {
  let h = 2166136261;
  for (let i = 0; i < value.length; i++) { h ^= value.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const seededShuffle = (items, seed, key) =>
  [...items].sort((a, b) => hashSeed(`${seed}:${key(a)}`) - hashSeed(`${seed}:${key(b)}`));

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();
const QB = db.collection('questionbankitems');
const TestSets = db.collection('testsets');
const TestAttempts = db.collection('testattempts');

const practice = await QB.find(
  { isPractice: true, reviewStatus: 'published', category: 'bank', subjectCanonical: MENTAL },
  { projection: { sourceId: 1, repeatGroupId: 1 } }
).toArray();
console.log(`published bank Analytical practice pool: ${practice.length} (need >= ${PICKS})`);
if (practice.length < PICKS) {
  console.log('BLOCKED: import Joy file + Joy approves/publishes first (scripts/import-analytical-practice.mjs). No changes made.');
  await client.close();
  process.exit(1);
}

let failures = 0;
for (const { slug, trackSlug } of TARGETS) {
  const set = await TestSets.findOne({ slug });
  if (!set) { console.error(`MISSING set ${slug}`); failures++; continue; }
  const attempts = await TestAttempts.countDocuments({ setSlug: slug });
  const docs = await QB.find({ sourceId: { $in: set.questionIds } }, { projection: { sourceId: 1, subjectCanonical: 1 } }).toArray();
  const subjById = new Map(docs.map((d) => [d.sourceId, d.subjectCanonical]));
  const mentalSlots = set.questionIds.map((id, i) => (subjById.get(id) === MENTAL ? i : -1)).filter((i) => i >= 0);
  // overlap of current set-3 Analytical PY ids with sets 1-2 (same track)
  const earlier = new Set();
  for (const n of [1, 2]) {
    const s = await TestSets.findOne({ slug: `mock-${trackSlug}-${n}` });
    for (const id of s?.questionIds || []) earlier.add(id);
  }
  const currOverlap = mentalSlots.filter((i) => earlier.has(set.questionIds[i])).length;
  console.log(`\n${slug}: total=${set.questionIds.length} analyticalSlots=${mentalSlots.length} currentOverlapWithSets1-2=${currOverlap} attempts=${attempts}`);
  if (mentalSlots.length !== PICKS) { console.error(`  FAIL expected ${PICKS} analytical slots`); failures++; continue; }
  if (attempts > 0 && !force) { console.error(`  BLOCKED: ${attempts} attempts exist — pass --force to override stability`); failures++; continue; }

  const ordered = seededShuffle(practice, `${slug}:mental-ability:practice`, (q) => q.sourceId);
  const usedGroups = new Set();
  const picked = [];
  for (const q of ordered) {
    if (picked.length >= PICKS) break;
    const g = q.repeatGroupId || q.sourceId;
    if (usedGroups.has(g)) continue;
    usedGroups.add(g);
    picked.push(q.sourceId);
  }
  const newIds = [...set.questionIds];
  mentalSlots.forEach((slot, k) => { newIds[slot] = picked[k]; });
  const newOverlap = picked.filter((id) => earlier.has(id)).length;
  console.log(`  plan: replace ${PICKS} analytical slots in place; practice overlap with sets1-2 analytical/PY = ${newOverlap}; other sections unchanged=${newIds.filter((id, i) => !mentalSlots.includes(i) && id === set.questionIds[i]).length}/${newIds.length - PICKS}`);
  if (apply) {
    await TestSets.updateOne({ slug }, { $set: { questionIds: newIds, updatedAt: new Date() } });
    console.log('  APPLIED');
  } else {
    console.log('  dry-run (pass --apply to write)');
  }
}
await client.close();
console.log(failures ? `\nFAILURES/BLOCKED: ${failures}` : '\nOK');
process.exit(failures ? 1 : 0);
