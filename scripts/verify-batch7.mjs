// Post-import verification for Batch 7 (61-70): statuses, held-note
// annotations present in DB bodies, U+FFFD scan across all TopicNotes.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}
const EXPECTED = [
  ['grammar-articles-determiners-agreement', 'published'],
  ['current-affairs', 'published'],
  ['ict-technology', 'published'],
  ['literature-history-periodicals-poetics', 'published'],
  ['international-history-politics-current-affairs', 'published'],
  ['quantitative-reasoning', 'published'],
  ['population-society-culture', 'published'],
  ['values-professional-ethics', 'published'],
  ['geography-environment-of-bangladesh', 'published'],
  ['number-system-digital-logic', 'published'],
];
const ANNOTATIONS = [
  ['current-affairs', 'King Charles III succeeded'],
  ['international-history-politics-current-affairs', 'সমুদ্র স্রোত'],
  ['population-society-culture', 'UNESCO'],
  ['population-society-culture', 'কমলগঞ্জ'],
  ['geography-environment-of-bangladesh', 'সুরমা–মেঘনা'],
  ['ict-technology', '৮ বা ১১'],
  ['number-system-digital-logic', 'ASCII'],
];
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();
let failures = 0;
const ok = (c, l, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${d ? '  ' + d : ''}`); if (!c) failures++; };
const docs = new Map();
for (const [key, exp] of EXPECTED) {
  const d = await db.collection('topicnotes').findOne({ topicKey: key, categorySlug: null });
  docs.set(key, d);
  ok(d?.status === exp, `${key} status=${exp}`, d ? `actual=${d.status} len=${(d.noteBn || '').length}` : 'MISSING');
}
for (const [key, needle] of ANNOTATIONS) {
  const d = docs.get(key);
  ok(!!d && String(d.noteBn || '').includes(needle), `${key} annotation present: ${needle.slice(0, 40)}`);
}
const all = await db.collection('topicnotes').find({}).toArray();
const glitchy = all.filter((d) => `${d.noteBn || ''}${(d.tricks || []).join('')}${(d.traps || []).join('')}`.includes('\uFFFD'));
ok(glitchy.length === 0, `U+FFFD scan across ${all.length} notes`, glitchy.map((d) => d.topicKey).join(','));
const pub = await db.collection('topicnotes').countDocuments({ status: 'published' });
const draft = await db.collection('topicnotes').countDocuments({ status: 'draft' });
console.log(`\ntotals: published=${pub} draft=${draft} all=${all.length}`);
await client.close();
console.log(failures ? `\nFAILURES: ${failures}` : '\nALL BATCH7 DB CHECKS PASSED');
process.exit(failures ? 1 : 0);
