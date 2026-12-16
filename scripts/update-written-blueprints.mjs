#!/usr/bin/env node
/**
 * Fix BCS written blueprint records in DB from freshly fetched BPSC official
 * text (https://bpsc.gov.bd/pages/static-pages/691997b3933eb65569dde2bf,
 * fetched 2026-12-16):
 *  - kind must be 'written' (DB had 'mcq' from an early seed pass)
 *  - sourceUrl = the BPSC BCS exam page; lastCheckedAt = 2026-12-16
 *  - sourceNoteBn records: general/technical 900 splits, both-cadre +200
 *    post-related paper (1100 total), viva 100 from 47th via SRO 412-I/2024
 *    (gazette 11 Dec 2024; BPSC page still prints the superseded 200).
 * Marks/subjects are re-asserted from the official page text; the script
 * refuses to write if current DB subjects differ from the verified splits.
 */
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

const SOURCE_URL = 'https://bpsc.gov.bd/pages/static-pages/691997b3933eb65569dde2bf';
const EXPECTED = {
  'bcs-written-general': [
    ['bangla', 200], ['english', 200], ['bangladesh-affairs', 200],
    ['international-affairs', 100], ['math', 100], ['general-science', 100],
  ],
  'bcs-written-technical': [
    ['bangla', 100], ['english', 200], ['bangladesh-affairs', 200],
    ['international-affairs', 100], ['math', 100], ['post-related', 200],
  ],
};
const NOTE = 'BPSC অফিসিয়াল বিসিএস পরীক্ষা পেজ (যাচাই: ১৬ ডিসেম্বর ২০২৬) অনুযায়ী লিখিত ৯০০ নম্বর, গড় পাস ৫০%। উভয় ক্যাডারের পছন্দক্রম দিলে পদ-সংশ্লিষ্ট বিষয়ের অতিরিক্ত ২০০ নম্বর (মোট ১১০০)। মৌখিক পরীক্ষা ৪৭তম বিসিএস থেকে ১০০ নম্বর (SRO 412-I/2024, গেজেট ১১ ডিসেম্বর ২০২৪ — BPSC পেজে পুরনো ২০০ নম্বরের বিবরণ এখনো রয়েছে)।';

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const coll = client.db().collection('blueprints');
let failures = 0;
for (const [trackSlug, expected] of Object.entries(EXPECTED)) {
  const doc = await coll.findOne({ trackSlug, isCurrent: true });
  if (!doc) { console.error(`MISSING current blueprint ${trackSlug}`); failures++; continue; }
  const actual = (doc.subjects || []).map((s) => [s.subjectKey, s.marks]);
  const match = JSON.stringify(actual) === JSON.stringify(expected) && doc.totalMarks === 900;
  console.log(`${trackSlug}: marksMatchOfficial=${match} kind=${doc.kind} checked=${doc.lastCheckedAt ? new Date(doc.lastCheckedAt).toISOString().slice(0, 10) : '-'}`);
  if (!match) { console.error(`  REFUSING: DB subjects ${JSON.stringify(actual)} != official ${JSON.stringify(expected)}`); failures++; continue; }
  if (dryRun) { console.log('  WOULD UPDATE kind/lastCheckedAt/sourceNoteBn'); continue; }
  await coll.updateOne({ _id: doc._id }, {
    $set: {
      kind: 'written',
      sourceUrl: SOURCE_URL,
      sourceName: 'Bangladesh Public Service Commission (BPSC) — BCS written examination mark distribution',
      sourceNoteBn: NOTE,
      lastCheckedAt: new Date('2026-12-16'),
      updatedAt: new Date(),
    },
  });
  console.log('  UPDATED');
}
await client.close();
console.log(failures ? `\nFAILURES: ${failures}` : '\nOK');
process.exit(failures ? 1 : 0);
