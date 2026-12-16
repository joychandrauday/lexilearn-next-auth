// After merges 89->62 and 90->54 are verified present in target bodies,
// delete the standalone draft TopicNotes for the two small topics so no
// standalone pages exist (content lives in the host notes).
// Usage: node scripts/cleanup-merged-standalone.mjs [--dry-run]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dryRun = process.argv.includes('--dry-run');
for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();
const checks = [
  ['current-affairs', '(Note 89 সংযোজন)'],
  ['syllogism-logical-deduction', '(Note 90 সংযোজন)'],
];
let failures = 0;
for (const [key, marker] of checks) {
  const host = await db.collection('topicnotes').findOne({ topicKey: key, categorySlug: null });
  const present = String(host?.noteBn || '').includes(marker);
  console.log(`${key}: merged heading present=${present} status=${host?.status}`);
  if (!present || host?.status !== 'published') failures++;
}
if (failures) {
  console.error('ABORT: merged content not verified in published hosts — standalone docs kept.');
  await client.close();
  process.exit(1);
}
for (const key of ['current-affairs-recent-events', 'analogy-classification']) {
  const r = await db.collection('topicnotes').countDocuments({ topicKey: key });
  console.log(`${key}: standalone docs=${r} ${dryRun ? '(dry-run, kept)' : ''}`);
  if (!dryRun) {
    const del = await db.collection('topicnotes').deleteMany({ topicKey: key });
    console.log(`  deleted=${del.deletedCount}`);
  }
}
await client.close();
console.log('DONE');
