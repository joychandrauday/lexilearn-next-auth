// Post-import verification for Batch 8 (71-80): statuses, held-note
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
  ['banking-terms-instruments-operations', 'draft'],
  ['science-ict-technology', 'published'],
  ['verbal-general-reasoning', 'draft'],
  ['institutions-infrastructure-current-affairs', 'published'],
  ['other-general-knowledge', 'draft'],
  ['other-bangla', 'draft'],
  ['clock-calendar-mirror', 'published'],
  ['world-history-wars', 'draft'],
  ['biology-plants-animals-microbes', 'draft'],
  ['abbreviations-full-forms', 'published'],
];
const ANNOTATIONS = [
  ['banking-terms-instruments-operations', 'bank-combined-5-bank-cash-2025-q084'],
  ['verbal-general-reasoning', 'চিত্র-নির্ভর'],
  ['other-general-knowledge', '৫ম–৭ম'],
  ['other-bangla', 'Call it a day'],
  ['world-history-wars', 'bcs-44-2022-q012'],
  ['biology-plants-animals-microbes', 'bcs-43-2021-q093'],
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
console.log(failures ? `\nFAILURES: ${failures}` : '\nALL BATCH8 DB CHECKS PASSED');
process.exit(failures ? 1 : 0);
