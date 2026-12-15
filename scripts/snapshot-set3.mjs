// Snapshot current mock-bb-ad-3 + mock-combined-senior-officer-3 questionIds
// to a JSON file (evidence for "other sections unchanged" after regeneration).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2];
if (!out) { console.error('Usage: node scripts/snapshot-set3.mjs <output.json>'); process.exit(2); }
for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const data = {};
for (const slug of ['mock-bb-ad-3', 'mock-combined-senior-officer-3']) {
  const doc = await client.db().collection('testsets').findOne({ slug });
  if (!doc) { console.error(`missing ${slug}`); process.exit(1); }
  data[slug] = doc.questionIds;
  console.log(`${slug}: ${doc.questionIds.length}q`);
}
fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
fs.writeFileSync(path.resolve(out), JSON.stringify(data, null, 2));
console.log(`snapshot -> ${out}`);
await client.close();
