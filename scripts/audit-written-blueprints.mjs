// Read-only: written blueprint records + tracks in DB and seed data.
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
const docs = await client.db().collection('blueprints').find({}).sort({ trackSlug: 1, version: 1 }).toArray();
console.log(`DB blueprints: ${docs.length}`);
for (const d of docs) {
  console.log(`${d.trackSlug} cat=${d.categorySlug} v=${d.version} kind=${d.kind || 'mcq'} current=${d.isCurrent} marks=${d.totalMarks} dur=${d.durationMinutes} checked=${d.lastCheckedAt ? new Date(d.lastCheckedAt).toISOString().slice(0, 10) : '-'}`);
  console.log(`  src: ${d.sourceUrl}`);
  console.log(`  subjects: ${(d.subjects || []).map((s) => s.subjectKey + ':' + s.marks).join(', ')}`);
}
const seed = JSON.parse(fs.readFileSync(path.join(ROOT, 'lib', 'prepare', 'seed-data.json'), 'utf8'));
console.log('\nSEED tracks (written stage):');
for (const t of seed.tracks.filter((x) => x.stage === 'written')) console.log(`  ${t.slug} (${t.categorySlug}) ${t.labelBn}`);
console.log('SEED written blueprints:');
for (const b of seed.blueprints.filter((x) => x.kind === 'written')) console.log(`  ${b.trackSlug} v${b.version} marks=${b.totalMarks} src=${b.sourceUrl} checked=${b.lastCheckedAt}`);
await client.close();
console.log('DONE');
