// Audit: publishable PY-only pool per (bank category x subjectCanonical),
// distinct repeatGroupId counts (= near-duplicate-collapsed unique count),
// existing TestSets / Blueprints in live DB. Read-only.
import { readFileSync } from 'node:fs';
import { MongoClient } from 'mongodb';

const env = readFileSync(new URL('../.env.local', import.meta.url), 'utf8');
const uri = env.match(/^MONGODB_URI=(.*)$/m)?.[1]?.trim().replace(/^"|"$/g, '');
if (!uri) { console.error('MONGODB_URI missing'); process.exit(1); }
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();
const qb = db.collection('questionbanks');
// collection name fallback check
const names = (await db.listCollections().toArray()).map(c => c.name);
console.log('collections sample:', names.filter(n => /question|testset|blueprint/i.test(n)).join(', '));
const COLL = names.includes('questionbanks') ? 'questionbanks' : names.find(n => /question/i.test(n));
const QB = db.collection(COLL);
console.log('using QB collection:', COLL, 'db:', db.databaseName);

const pyFilter = {
  cancelled: { $ne: true }, stale: { $ne: true },
  isPublished: true, verified: 'cross-checked', isPractice: { $ne: true },
};
console.log('TOTAL publishable PY:', await QB.countDocuments(pyFilter));
console.log('TOTAL publishable incl practice-published:', await QB.countDocuments({
  cancelled: { $ne: true }, stale: { $ne: true },
  $or: [{ isPublished: true, verified: 'cross-checked' }, { isPractice: true, reviewStatus: 'published' }],
}));
// field sample
const sample = await QB.findOne(pyFilter);
console.log('sample keys:', sample ? Object.keys(sample).sort().join(',') : 'NONE');
if (sample) console.log('sample:', JSON.stringify({ sourceId: sample.sourceId, category: sample.category, subjectCanonical: sample.subjectCanonical, topicCanonical: sample.topicCanonical, exam: sample.exam, year: sample.year, verified: sample.verified, isPublished: sample.isPublished, isPractice: sample.isPractice, cancelled: sample.cancelled, repeatGroupId: sample.repeatGroupId, repeatCount: sample.repeatCount }).slice(0, 600));

const cats = ['bank', 'bcs', 'ntrca', 'primary', 'psc-noncadre'];
for (const cat of cats) {
  const rows = await QB.aggregate([
    { $match: { ...pyFilter, category: cat } },
    { $group: { _id: '$subjectCanonical', raw: { $sum: 1 },
      groups: { $addToSet: { $ifNull: ['$repeatGroupId', '$sourceId'] } } } },
    { $sort: { _id: 1 } },
  ]).toArray();
  const totalRaw = rows.reduce((s, r) => s + r.raw, 0);
  const totalUniq = rows.reduce((s, r) => s + r.groups.length, 0);
  console.log(`\n== category=${cat} raw=${totalRaw} uniqueRepeatGroups=${totalUniq} ==`);
  for (const r of rows) console.log(`  ${String(r._id).padEnd(38)} raw=${String(r.raw).padStart(5)} unique=${r.groups.length}`);
  if (!rows.length) console.log('  (none)');
}

// Existing test sets + blueprints
try {
  const ts = db.collection('testsets');
  const sets = await ts.find({}, { projection: { slug: 1, level: 1, categorySlug: 1, trackSlug: 1, setNumber: 1, durationMinutes: 1, negativeMark: 1, blueprintVersion: 1 } }).toArray()
    .catch(async () => ts.find({}).toArray());
  console.log(`\nTestSets total=${sets.length}`);
  const byMock = {};
  for (const s of sets) { const k = `${s.level}:${s.categorySlug}:${s.trackSlug}:${s.setNumber} q?`; byMock[k] = (byMock[k] || 0) + 1; }
  // sizes
  const all = await ts.find({ level: 'mock' }).project({ slug: 1, categorySlug: 1, trackSlug: 1, setNumber: 1, questionIds: 1, durationMinutes: 1, negativeMark: 1, blueprintVersion: 1 }).toArray().catch(() => []);
  for (const s of all) console.log(`  MOCK ${s.slug} cat=${s.categorySlug} track=${s.trackSlug} n=${(s.questionIds||[]).length} dur=${s.durationMinutes} neg=${s.negativeMark} bpv=${s.blueprintVersion}`);
  const nonmock = sets.filter(s => s.level !== 'mock').length;
  console.log('  non-mock sets:', nonmock);
} catch (e) { console.log('TestSets error:', e.message); }

try {
  const bp = db.collection('blueprints');
  const docs = await bp.find({}).project({ trackSlug: 1, categorySlug: 1, version: 1, isCurrent: 1, kind: 1, totalQuestions: 1, durationMinutes: 1, negativeMark: 1, subjects: 1 }).toArray();
  console.log(`\nBlueprints in DB: ${docs.length}`);
  for (const d of docs) console.log(`  ${d.trackSlug} cat=${d.categorySlug} v=${d.version} current=${d.isCurrent} kind=${d.kind} totalQ=${d.totalQuestions} dur=${d.durationMinutes} neg=${d.negativeMark} subjects=${(d.subjects||[]).map(s=>`${s.subjectKey}:${s.questionCount}`).join(',')}`);
} catch (e) { console.log('Blueprints error:', e.message); }

await client.close();
console.log('\nDONE');
