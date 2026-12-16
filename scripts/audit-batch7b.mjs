// Read-only: broader suspect-item searches in question bank.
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
async function findItems(label, filter) {
  const docs = await QB.find(filter).limit(10).toArray();
  console.log(`\n== ${label} (${docs.length}) ==`);
  for (const d of docs) {
    console.log(`  [${d.sourceId}] exam=${d.exam} year=${d.year} verified=${d.verified} published=${d.isPublished} cancelled=${d.cancelled}`);
    console.log(`    Q: ${String(d.question).slice(0, 220)}`);
    console.log(`    opts: ${JSON.stringify(d.options)} answerIndex=${d.answerIndex} correct=${d.correctAnswer}`);
  }
}
await findItems('62 Elizabeth/Charles any category', { $or: [{ question: /Elizabeth/i }, { question: /Charles/i }, { options: /Elizabeth|Charles III/i }] });
await findItems('62 Combined 10-bank SO 2023 (bank)', { category: 'bank', exam: /10-b?ank.*SO|Combined 10/i, year: 2023 });
await findItems('65 climate element', { $or: [{ question: /climate|জলবায়ু/i }, { options: /ocean current|সমুদ্র স্রোত/i }] });
await findItems('67 Manipuri broader', { $or: [{ question: /মণিপুর|মনিপুর|Manipuri/i }, { options: /মণিপুর|Manipuri/i }] });
await client.close();
console.log('\nDONE');
