// Read-only dump of catch-all topic items (other-english, other-bangladesh-affairs,
// other-math) from publishable PY pool, for appendix authoring.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || path.join(process.env.TEMP, 'owlprep-slice2-evidence', 'catchall-items.json');
for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}
const taxonomy = JSON.parse(fs.readFileSync(path.join(ROOT, 'lib', 'prepare', 'taxonomy.json'), 'utf8'));
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const QB = client.db().collection('questionbankitems');
const PY = { isPublished: true, verified: 'cross-checked', cancelled: { $ne: true }, stale: { $ne: true }, isPractice: { $ne: true } };
const result = {};
for (const key of ['other-english', 'other-bangladesh-affairs', 'other-math']) {
  const t = taxonomy.topics.find((x) => x.key === key);
  const subj = taxonomy.subjects.find((s) => s.key === t.subjectKey);
  const docs = await QB.find({ ...PY, subjectCanonical: subj.canonical, topicCanonical: t.canonical })
    .project({ sourceId: 1, category: 1, exam: 1, year: 1, question: 1, options: 1, answerIndex: 1, correctAnswer: 1 })
    .sort({ exam: 1, sourceId: 1 }).toArray();
  result[key] = docs.map((d) => ({ sourceId: d.sourceId, category: d.category, exam: d.exam, year: d.year, question: d.question, options: d.options, answerIndex: d.answerIndex, correctAnswer: d.correctAnswer }));
  console.log(`${key} (${t.subjectKey}): ${docs.length} publishable PY`);
  for (const d of result[key]) console.log(`  [${d.sourceId}] ${d.exam} ${d.year} :: ${String(d.question).slice(0, 110)} => ${d.correctAnswer}`);
}
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(result, null, 1), 'utf8');
console.log(`\ndump -> ${out}`);
await client.close();
