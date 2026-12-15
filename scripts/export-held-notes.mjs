// Export held TopicNotes (21/27/57) full text to JSON for amendment work.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const out = process.argv[2] || path.join(process.env.TEMP, 'owlprep-slice2-evidence', 'held-notes-export.json');
for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}
const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const docs = await client.db().collection('topicnotes').find({
  topicKey: { $in: ['bangladesh-constitution-government-institutions', 'constitution-law-government', 'cyber-security-emerging-technology'] },
}).toArray();
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(docs, null, 1), 'utf8');
console.log(`exported ${docs.length} docs -> ${out}`);
await client.close();
