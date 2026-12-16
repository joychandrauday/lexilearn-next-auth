// Read-only: locate 65 climate-element item in QB.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const QB = client.db().collection('questionbankitems');
const filters = [
  { exam: /18th NTRCA/i, question: /জলবায়ু|উপাদান/ },
  { question: /জলবায়ুর উপাদান/ },
  { options: /সমুদ্র স্রোত/ },
];
for (const f of filters) {
  const docs = await QB.find(f).limit(10).toArray();
  console.log(`\nfilter=${JSON.stringify(f)} -> ${docs.length}`);
  for (const d of docs) {
    console.log(`  [${d.sourceId}] exam=${d.exam} year=${d.year} verified=${d.verified} published=${d.isPublished} cancelled=${d.cancelled}`);
    console.log(`    Q: ${String(d.question).slice(0, 200)}`);
    console.log(`    opts: ${JSON.stringify(d.options)} idx=${d.answerIndex} correct=${d.correctAnswer}`);
  }
}
await client.close();
console.log('DONE');
