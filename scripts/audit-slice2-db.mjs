// Read-only slice-2 DB audit: practice pool state, set-3 attempts (regeneration
// stability impact), users count.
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
const qb = db.collection('questionbankitems');
console.log('practice total:', await qb.countDocuments({ isPractice: true }));
console.log('practice by reviewStatus:', await qb.aggregate([{ $match: { isPractice: true } }, { $group: { _id: '$reviewStatus', n: { $sum: 1 } } }]).toArray());
console.log('practice by subjectCanonical:', await qb.aggregate([{ $match: { isPractice: true } }, { $group: { _id: '$subjectCanonical', n: { $sum: 1 } } }, { $sort: { n: -1 } }]).toArray());
const ex = await qb.findOne({ isPractice: true });
console.log('practice sample:', ex ? JSON.stringify({ sourceId: ex.sourceId, category: ex.category, subject: ex.subject, subjectCanonical: ex.subjectCanonical, topic: ex.topic, topicCanonical: ex.topicCanonical, reviewStatus: ex.reviewStatus, verified: ex.verified, isPublished: ex.isPublished, exam: ex.exam, year: ex.year, answerIndex: ex.answerIndex, optsLen: ex.options?.length, hasExplBn: !!ex.explanationBn }) : 'NONE');
console.log('Mental Ability & Analytical practice (published):', await qb.countDocuments({ isPractice: true, subjectCanonical: 'Mental Ability & Analytical', reviewStatus: 'published' }));
console.log('attempts mock-bb-ad-3:', await db.collection('testattempts').countDocuments({ setSlug: 'mock-bb-ad-3' }));
console.log('attempts mock-combined-senior-officer-3:', await db.collection('testattempts').countDocuments({ setSlug: 'mock-combined-senior-officer-3' }));
console.log('attempts all mocks:', await db.collection('testattempts').countDocuments({ level: 'mock' }));
fs.existsSync(path.join(ROOT, 'public', 'fonts', 'HindSiliguri-Regular.ttf')) ? console.log('font Regular exists') : console.log('font Regular MISSING');
fs.existsSync(path.join(ROOT, 'public', 'fonts', 'HindSiliguri-Bold.ttf')) ? console.log('font Bold exists') : console.log('font Bold MISSING');
await client.close();
console.log('DONE');
