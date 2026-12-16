// Read-only: correct topicKey for note 84 via QB record topicCanonical.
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
console.log('taxonomy topics matching education/health/everyday:');
for (const t of taxonomy.topics.filter((x) => /education|health|everyday/i.test(x.key + ' ' + x.canonical))) {
  console.log(`  ${t.key} | ${t.subjectKey} | ${t.labelBn} | canonical=${t.canonical}`);
}
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const d = await client.db().collection('questionbankitems').findOne({ sourceId: 'ntrca-13-2016-college-q094' });
console.log(`\nq094 subjectCanonical=${d.subjectCanonical} topicCanonical=${d.topicCanonical}`);
const m = taxonomy.topics.find((t) => t.canonical === d.topicCanonical);
console.log(`matching taxonomy topic: ${m ? m.key + ' (' + m.subjectKey + ')' : 'NONE'}`);
// all QB items in that topic (publishable) count
const cnt = await client.db().collection('questionbankitems').countDocuments({
  subjectCanonical: d.subjectCanonical, topicCanonical: d.topicCanonical,
  isPublished: true, verified: 'cross-checked', cancelled: { $ne: true }, stale: { $ne: true }, isPractice: { $ne: true },
});
console.log(`publishable PY in that canonical topic: ${cnt}`);
await client.close();
