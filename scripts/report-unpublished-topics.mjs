#!/usr/bin/env node
/**
 * Task B queue report (READ-ONLY): taxonomy topics with NO published
 * TopicNote, ranked by publishable PY count descending (top 20).
 * Publishable PY = isPublished && verified='cross-checked', not cancelled/
 * stale, isPractice excluded — the same pool mocks draw from.
 * A topic counts as covered if a published note exists for its topicKey
 * in ANY category (including categorySlug=null, which the topic pages use).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}
const taxonomy = JSON.parse(fs.readFileSync(path.join(ROOT, 'lib', 'prepare', 'taxonomy.json'), 'utf8'));
const topicByPair = new Map(taxonomy.topics.map((t) => [`${t.subjectKey}\n${t.canonical}`, t]));
const subjectKeyByCanonical = new Map(taxonomy.subjects.map((s) => [s.canonical, s.key]));

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();

const published = await db.collection('topicnotes').find({ status: 'published' }).project({ topicKey: 1, categorySlug: 1 }).toArray();
const publishedKeys = new Set(published.map((d) => d.topicKey));
console.log(`published notes: ${published.length} covering ${publishedKeys.size} topicKeys (of ${taxonomy.topics.length})`);

const PY = { isPublished: true, verified: 'cross-checked', cancelled: { $ne: true }, stale: { $ne: true }, isPractice: { $ne: true } };
const rows = await db.collection('questionbankitems').aggregate([
  { $match: PY },
  { $group: { _id: { s: '$subjectCanonical', t: '$topicCanonical', c: '$category' }, n: { $sum: 1 } } },
]).toArray();

const counts = new Map(); // topicKey -> {total, byCat}
for (const r of rows) {
  const sk = subjectKeyByCanonical.get(r._id.s);
  const topic = sk ? topicByPair.get(`${sk}\n${r._id.t}`) : null;
  if (!topic) continue;
  const cur = counts.get(topic.key) || { total: 0, byCat: {} };
  cur.total += r.n;
  cur.byCat[r._id.c || '(none)'] = (cur.byCat[r._id.c || '(none)'] || 0) + r.n;
  counts.set(topic.key, cur);
}

const uncovered = taxonomy.topics
  .filter((t) => !publishedKeys.has(t.key))
  .map((t) => ({ topic: t, count: counts.get(t.key)?.total || 0, byCat: counts.get(t.key)?.byCat || {} }))
  .sort((a, b) => b.count - a.count);

console.log(`\nUncovered topics: ${uncovered.length} (top 20 by publishable PY count)`);
console.log('rank | PYcount | topicKey | subject | labelBn | byCategory');
uncovered.slice(0, 20).forEach((u, i) => {
  const byCat = Object.entries(u.byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k}=${v}`).join(', ');
  console.log(`${String(i + 1).padStart(4)} | ${String(u.count).padStart(7)} | ${u.topic.key} | ${u.topic.subjectKey} | ${u.topic.labelBn} | ${byCat}`);
});
const zero = uncovered.filter((u) => u.count === 0).length;
console.log(`\nUncovered with 0 publishable PY: ${zero}`);
await client.close();
console.log('DONE (read-only; no notes written)');
