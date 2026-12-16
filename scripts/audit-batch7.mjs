// Read-only Batch-7 audit: existing TopicNotes for 61-70 topics +
// suspect-item verification against question-bank originals.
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
const db = client.db();
const KEYS = ['grammar-articles-determiners-agreement', 'current-affairs', 'ict-technology', 'literature-history-periodicals-poetics', 'international-history-politics-current-affairs', 'quantitative-reasoning', 'population-society-culture', 'values-professional-ethics', 'geography-environment-of-bangladesh', 'number-system-digital-logic'];
const notes = await db.collection('topicnotes').find({ topicKey: { $in: KEYS } }).toArray();
console.log(`existing notes for batch7 topics: ${notes.length}`);
for (const n of notes) console.log(`  ${n.topicKey} cat=${n.categorySlug} status=${n.status} len=${(n.noteBn || '').length}`);

const QB = db.collection('questionbankitems');
async function findItems(label, pattern, extra = {}) {
  const docs = await QB.find({ ...extra, $or: pattern }).limit(8).toArray();
  console.log(`\n== ${label} (${docs.length}) ==`);
  for (const d of docs) {
    console.log(`  [${d.sourceId}] exam=${d.exam} year=${d.year} verified=${d.verified} published=${d.isPublished} cancelled=${d.cancelled}`);
    console.log(`    Q: ${String(d.question).slice(0, 200)}`);
    console.log(`    opts: ${JSON.stringify(d.options)} answerIndex=${d.answerIndex} correct=${d.correctAnswer}`);
  }
  return docs;
}
await findItems('62 Queen Elizabeth (bank, Combined 10-bank SO 2023)', [
  { question: /Queen Elizabeth/i }, { question: /Charles III/i },
], { category: 'bank' });
await findItems('65 climate element not (জলবায়ুর উপাদান নয়)', [
  { question: /জলবায়ু.*উপাদান নয়|উপাদান নয়.*জলবায়ু/ }, { question: /সমুদ্র স্রোত/ },
]);
await findItems('67 UNESCO intangible heritage (50th BCS)', [
  { question: /UNESCO|ইউনেস্কো/ }, { question: /বাউল|জামদানি|মঙ্গল শোভাযাত্রা/ },
], { category: 'bcs' });
await findItems('67 Manipuri (45th BCS)', [
  { question: /মণিপুরি|Manipuri/ },
]);
await findItems('69 longest river (50th BCS)', [
  { question: /দীর্ঘতম নদী/ },
]);
await client.close();
console.log('\nDONE');
