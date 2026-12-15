// Read-only audit of held TopicNotes (21/27/57/08) in DB.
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
const coll = db.collection('topicnotes');
const keys = ['bangladesh-constitution-government-institutions', 'cyber-security-emerging-technology', 'geometry-mensuration-trigonometry'];
// also find any constitution topic notes by regex
const docs = await coll.find({ $or: [{ topicKey: { $in: keys } }, { topicKey: /constitution/i }] }).sort({ topicKey: 1, categorySlug: 1 }).toArray();
console.log(`topicnotes matching: ${docs.length}`);
for (const d of docs) {
  console.log(`\nKEY=${d.topicKey} cat=${d.categorySlug} status=${d.status} noteBnLen=${(d.noteBn || '').length} tricks=${d.tricks?.length || 0} traps=${d.traps?.length || 0} resources=${d.linkedResources?.length || 0}`);
  console.log(`  title-ish first 160: ${(d.noteBn || '').slice(0, 160).replace(/\s+/g, ' ')}`);
}
const all = await coll.countDocuments({});
const pub = await coll.countDocuments({ status: 'published' });
console.log(`\nTOTAL topicnotes=${all} published=${pub}`);
await client.close();
console.log('DONE');
