// Read-only: per-set subjectCanonical distribution + repeat-group dup check
// + pairwise overlaps, straight from stored TestSets in DB.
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
const QB = db.collection('questionbankitems');
const sets = await db.collection('testsets').find({ level: 'mock' }).sort({ trackSlug: 1, setNumber: 1 }).toArray();
console.log(`mock sets in DB: ${sets.length}`);
const byTrack = new Map();
for (const s of sets) {
  if (!byTrack.has(s.trackSlug)) byTrack.set(s.trackSlug, []);
  byTrack.get(s.trackSlug).push(s);
}
const groupById = new Map();
for (const s of sets) {
  const docs = await QB.find({ sourceId: { $in: s.questionIds } }, { projection: { sourceId: 1, subjectCanonical: 1, repeatGroupId: 1, verified: 1, isPublished: 1, cancelled: 1, stale: 1, isPractice: 1 } }).toArray();
  for (const d of docs) groupById.set(d.sourceId, d);
  const dist = {};
  let bad = 0;
  for (const d of docs) {
    dist[d.subjectCanonical] = (dist[d.subjectCanonical] || 0) + 1;
    if (!(d.isPublished && d.verified === 'cross-checked' && d.cancelled !== true && d.stale !== true && d.isPractice !== true)) bad++;
  }
  const groups = s.questionIds.map((id) => groupById.get(id)?.repeatGroupId || id);
  const dupG = groups.length - new Set(groups).size;
  const missing = s.questionIds.length - docs.length;
  console.log(`${s.slug} n=${s.questionIds.length} dur=${s.durationMinutes} neg=${s.negativeMark} bpv=${s.blueprintVersion} badPY=${bad} missingDocs=${missing} dupGroups=${dupG}`);
  console.log(`  subjects: ${Object.entries(dist).sort().map(([k, v]) => `${k}=${v}`).join(', ')}`);
}
for (const [track, list] of byTrack) {
  list.sort((a, b) => a.setNumber - b.setNumber);
  const ov = (a, b) => list[a].questionIds.filter((id) => new Set(list[b].questionIds).has(id)).length;
  if (list.length === 3) console.log(`overlap ${track}: 1-2=${ov(0, 1)} 1-3=${ov(0, 2)} 2-3=${ov(1, 2)}`);
}
// synthetic cleanup confirmation
const leftovers = await db.collection('testattempts').countDocuments({ guestId: { $regex: '^verify-slice1-' } });
console.log(`leftover verify-slice1 testattempts: ${leftovers}`);
await client.close();
