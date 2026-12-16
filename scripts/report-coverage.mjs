// Coverage audit (read-only): taxonomy topics vs TopicNote docs.
// Dedicated coverage = a TopicNote doc exists (any status) for the topicKey.
// Remaining topics are printed for merged-coverage accounting.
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
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();
const docs = await db.collection('topicnotes').find({}).project({ topicKey: 1, status: 1, categorySlug: 1 }).toArray();
const dedicated = new Set(docs.map((d) => d.topicKey));
const published = new Set(docs.filter((d) => d.status === 'published').map((d) => d.topicKey));
console.log(`taxonomy topics: ${taxonomy.topics.length}`);
console.log(`dedicated notes (any status): ${dedicated.size} topicKeys`);
console.log(`published notes: ${published.size} topicKeys`);
const remaining = taxonomy.topics.filter((t) => !dedicated.has(t.key));
console.log(`\nTopics WITHOUT a dedicated note (${remaining.length}):`);
for (const t of remaining) console.log(`  ${t.key} | ${t.subjectKey} | ${t.labelBn}`);
// PY counts for remaining (publishable PY only)
const PY = { isPublished: true, verified: 'cross-checked', cancelled: { $ne: true }, stale: { $ne: true }, isPractice: { $ne: true } };
for (const t of remaining) {
  const subj = taxonomy.subjects.find((s) => s.key === t.subjectKey);
  const n = await db.collection('questionbankitems').countDocuments({ ...PY, subjectCanonical: subj?.canonical, topicCanonical: t.canonical });
  console.log(`  PY ${n} :: ${t.key}`);
}
await client.close();
console.log('DONE');
