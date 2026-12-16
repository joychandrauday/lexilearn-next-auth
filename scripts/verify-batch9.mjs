// Post-import verification for Batch 9 (81-90): statuses, held-note
// annotations in DB bodies, U+FFFD scan across all TopicNotes.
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
  ['global-economy-trade-development', 'published'],
  ['environment-climate-global-issues', 'published'],
  ['environment-climate-disaster', 'published'],
  ['education-health-everyday-knowledge', 'draft'],
  ['ethics-concepts-theories-philosophers', 'draft'],
  ['national-symbols-awards-personalities', 'draft'],
  ['earth-space-astronomy', 'published'],
  ['everyday-science-inventions-technology', 'published'],
  ['current-affairs-recent-events', 'draft'],
  ['analogy-classification', 'draft'],
];
const ANNOTATIONS = [
  ['education-health-everyday-knowledge', 'ntrca-13-2016-college-q094'],
  ['ethics-concepts-theories-philosophers', 'Overlap (Note 49)'],
  ['national-symbols-awards-personalities', 'Overlap (Note 58)'],
  ['current-affairs-recent-events', 'Note 62'],
  ['analogy-classification', 'Note 54'],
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
  ok(!!d && String(d.noteBn || '').includes(needle), `${key} annotation present: ${needle.slice(0, 44)}`);
}
const all = await db.collection('topicnotes').find({}).toArray();
const glitchy = all.filter((d) => `${d.noteBn || ''}${(d.tricks || []).join('')}${(d.traps || []).join('')}`.includes('\uFFFD'));
ok(glitchy.length === 0, `U+FFFD scan across ${all.length} notes`, glitchy.map((d) => d.topicKey).join(','));
const pub = await db.collection('topicnotes').countDocuments({ status: 'published' });
const draft = await db.collection('topicnotes').countDocuments({ status: 'draft' });
console.log(`\ntotals: published=${pub} draft=${draft} all=${all.length}`);
await client.close();
console.log(failures ? `\nFAILURES: ${failures}` : '\nALL BATCH9 DB CHECKS PASSED');
process.exit(failures ? 1 : 0);
