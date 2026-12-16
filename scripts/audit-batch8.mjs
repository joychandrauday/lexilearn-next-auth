// Read-only Batch-8 audit: existing notes + suspect items vs QB originals.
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
for (const k of ['banking-terms-instruments-operations', 'science-ict-technology', 'verbal-general-reasoning', 'institutions-infrastructure-current-affairs', 'other-general-knowledge', 'other-bangla', 'clock-calendar-mirror', 'world-history-wars', 'biology-plants-animals-microbes', 'abbreviations-full-forms']) {
  const t = taxonomy.topics.find((x) => x.key === k);
  console.log(`taxonomy ${k}: ${t ? t.subjectKey + ' | ' + t.labelBn : 'MISSING'}`);
}

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();
const QB = db.collection('questionbankitems');
const KEYS = ['banking-terms-instruments-operations', 'science-ict-technology', 'verbal-general-reasoning', 'institutions-infrastructure-current-affairs', 'other-general-knowledge', 'other-bangla', 'clock-calendar-mirror', 'world-history-wars', 'biology-plants-animals-microbes', 'abbreviations-full-forms'];
const notes = await db.collection('topicnotes').find({ topicKey: { $in: KEYS } }).toArray();
console.log(`\nexisting notes for batch8 topics: ${notes.length}`);
for (const n of notes) console.log(`  ${n.topicKey} cat=${n.categorySlug} status=${n.status}`);

async function findItems(label, filter) {
  const docs = await QB.find(filter).limit(8).toArray();
  console.log(`\n== ${label} (${docs.length}) ==`);
  for (const d of docs) {
    console.log(`  [${d.sourceId}] exam=${d.exam} year=${d.year} verified=${d.verified} published=${d.isPublished} cancelled=${d.cancelled}`);
    console.log(`    Q: ${String(d.question).slice(0, 220)}`);
    console.log(`    opts: ${JSON.stringify(d.options)} idx=${d.answerIndex} correct=${d.correctAnswer}`);
  }
}
await findItems('71 least costly deposit (Combined 5-bank Cash 2025)', { exam: /5-b?ank Cash/i, $or: [{ question: /least costly/i }, { question: /costly deposit|SSTD|STD/i }] });
await findItems('76 Call it a day (16th NTRCA School 2019)', { exam: /16th NTRCA/i, $or: [{ question: /Call it a day/i }, { options: /Call it a day/i }] });
await findItems('78 Camp David (44th BCS)', { exam: /44th BCS/i, $or: [{ question: /Camp David/i }, { options: /জর্দান|Jordan/i }] });
await findItems('79 COVID virus genetic material (43rd BCS)', { exam: /43rd BCS/i, $or: [{ question: /COVID|mRNA/i }, { options: /mRNA/ }] });
await client.close();
console.log('\nDONE');
