#!/usr/bin/env node
/**
 * Append catch-all leftovers (other-english / other-bangladesh-affairs /
 * other-math) as honest short appendices to sibling published notes
 * (Joy decision 2026-12-16):
 *   other-english (36 publishable PY) -> Note 19 (transformations/verb-forms)
 *                                        + Note 05 (meaning/synonym-in-context)
 *   other-bangladesh-affairs (7)       -> Note 74 (institutions...)
 *   other-math (3)                     -> Note 66 (quantitative-reasoning)
 * Counts are queried from the publishable PY pool at runtime; appendix
 * patterns/traps summarize the actual dumped items (audit-catchall-topics).
 * Idempotent: skips a target whose appendix heading already exists.
 * Usage: node scripts/append-catchall-appendices.mjs [--dry-run]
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
const taxonomy = JSON.parse(fs.readFileSync(path.join(ROOT, 'lib', 'prepare', 'taxonomy.json'), 'utf8'));
const PY = { isPublished: true, verified: 'cross-checked', cancelled: { $ne: true }, stale: { $ne: true }, isPractice: { $ne: true } };

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();
const QB = db.collection('questionbankitems');

async function countFor(topicKey) {
  const t = taxonomy.topics.find((x) => x.key === topicKey);
  const subj = taxonomy.subjects.find((s) => s.key === t.subjectKey);
  return QB.countDocuments({ ...PY, subjectCanonical: subj.canonical, topicCanonical: t.canonical });
}
const nEnglish = await countFor('other-english');
const nBdAffairs = await countFor('other-bangladesh-affairs');
const nMath = await countFor('other-math');
console.log(`live publishable PY counts: other-english=${nEnglish} other-bangladesh-affairs=${nBdAffairs} other-math=${nMath}`);

const APPENDICES = [
  {
    targetTopicKey: 'grammar-tense-voice-narration',
    marker: 'পরিশিষ্ট: অন্যান্য ইংরেজি (Other) — বাক্য রূপান্তর ও verb-form',
    text: `পরিশিষ্ট: অন্যান্য ইংরেজি (Other) — বাক্য রূপান্তর ও verb-form

taxonomy-র 'other-english' topic-এর ${nEnglish}টি publishable PY-এর বড় অংশই sentence transformation ও প্রেক্ষাপটে verb-form — মূলত NTRCA (স্কুল/কলেজ ২০১৬–২০২৪) থেকে। আলাদা topic note না করে এই note-এর শেষে পরিশিষ্ট হিসেবে রাখা হলো।
- রূপান্তরের ছাঁচ: little → any (There is little milk → Is there any milk...?); comparative থেকে positive-এ not...as (Money is sweeter than honey → Honey is not so sweet as money); negative idiom (He tried his best → He left no stone unturned); exclamatory (I wish I had seen you → Had I seen you...!); simple↔complex (Move and die → By moving you will die; so...that completion)।
- প্রেক্ষাপটে verb-form: while I (cook) → was cooking; I have left the room but he (enter) → has entered — 17th ও 18th NTRCA College-এ হুবহু ফিরেছে (repeat trap); I am sure that he (pass) → will pass; He (get) the letter just now → got।
- ফাঁদ: little-এর পরে any বসে; degree বদলালে not...as-এর গঠন মেলাতে হয়; সময়-সংকেত (just now, while) দেখে perfect/past continuous বাছাই করো।`,
  },
  {
    targetTopicKey: 'analogy-sentence-completion',
    marker: 'পরিশিষ্ট: অন্যান্য ইংরেজি (Other) — অর্থ ও সমার্থক',
    text: `পরিশিষ্ট: অন্যান্য ইংরেজি (Other) — অর্থ ও সমার্থক

'other-english' topic-এর ${nEnglish}টি publishable PY-এর meaning-in-context অংশ: প্রেক্ষাপটে শব্দ/idiom-এর অর্থ ও সমার্থক — আলাদা topic note না করে এই note-এর শেষে পরিশিষ্ট হিসেবে রাখা হলো।
- confirm = bear out (16th NTRCA School 2019 ও Railway ASM 2026-এ হুবহু ফিরেছে); Achilles heel = vulnerable point; off and on = occasionally; in black and white = in writing; pragmatic = practical; decade = ten years; heritage = tradition; cosmology = creation of the universe; adulteration = to make impure by adding inferior ingredients।
- ফাঁদ: একই সমার্থক জোড়া ভিন্ন paper-এ ফিরে আসে — পরিচিত idiom-এর অর্থ option-এ থাকলেই সরাসরি দাগাও; কাছাকাছি অর্থের option থাকলে বাক্যের প্রেক্ষাপট মেলাও (PSC AD 2025-এর closest-meaning paraphrase প্রশ্ন)।`,
  },
  {
    targetTopicKey: 'institutions-infrastructure-current-affairs',
    marker: 'পরিশিষ্ট: অন্যান্য বাংলাদেশ বিষয়াবলি (Other)',
    text: `পরিশিষ্ট: অন্যান্য বাংলাদেশ বিষয়াবলি (Other)

taxonomy-র 'other-bangladesh-affairs' topic-এর ${nBdAffairs}টি publishable PY — আলাদা topic note না করে এই note-এর শেষে পরিশিষ্ট হিসেবে রাখা হলো।
- PSC সচিবালয় AD (সেপ্টেম্বর ২০২৫) থেকে ৩টি একসাথে: ঢাকায় প্রথম শহিদ মিনার তৈরি হয় ২৩ ফেব্রুয়ারি ১৯৫২; ঢাকা গেইটের নির্মাতা মীর জুমলা; বাংলাদেশ ধান গবেষণা ইনস্টিটিউটের উচ্চ ফলনশীল জাত ১২১টি (সংখ্যাটি সময়ের সঙ্গে বাড়ে — সালসহ পড়ো)।
- ছড়ানো তথ্য: CCS-এর পূর্ণরূপ Covenanted Civil Service (51st BCS Special 2026); ব্রিটিশ ভারতের শেষ গভর্নর/ভাইসরয় লর্ড মাউন্টব্যাটেন; বিশ্বের সবচেয়ে বড় NGO ব্র্যাক (ATEO 2025); ময়নামতির পূর্বনাম রোহিতগিরি (Railway ASM 2026)।
- ফাঁদ: তারিখের নির্ভুলতা (২১/২৩/২৬ ফেব্রুয়ারির গোলমাল) ও ক্রমবর্ধমান সংখ্যা — প্রশ্নের সাল মিলিয়ে উত্তর দাও।`,
  },
  {
    targetTopicKey: 'quantitative-reasoning',
    marker: 'পরিশিষ্ট: অন্যান্য গণিত (Other)',
    text: `পরিশিষ্ট: অন্যান্য গণিত (Other)

taxonomy-র 'other-math' topic-এর মাত্র ${nMath}টি publishable PY — আলাদা topic note না করে এই note-এর শেষে পরিশিষ্ট হিসেবে রাখা হলো।
- .01 × .01 = 0.0001 (14th NTRCA College 2017) — দশমিক গুণে দশমিক স্থানের সংখ্যা যোগ হয়।
- ০ ÷ ০ = অনির্ণেয় (undefined) (Primary 2024) — শূন্য বা অসীম নয়।
- দিক-সমস্যা (Primary 2022): গ্রীষ্মের বিকেলে সূর্য সামনে থাকা মানে মুখ পশ্চিম দিকে — সময় থেকে দিক বের করার ছাঁচ।
- ফাঁদ: ০÷০-কে ০ বা ∞ ভাবা ভুল; দশমিক গুণে শূন্যের সংখ্যা গুনতে ভুল হয়।`,
  },
];

let failures = 0;
for (const app of APPENDICES) {
  const doc = await db.collection('topicnotes').findOne({ topicKey: app.targetTopicKey, categorySlug: null });
  if (!doc) { console.error(`MISSING target note ${app.targetTopicKey}`); failures++; continue; }
  if (String(doc.noteBn || '').includes(app.marker)) {
    console.log(`SKIP ${app.targetTopicKey}: appendix already present`);
    continue;
  }
  const newBody = `${String(doc.noteBn || '').trim()}\n\n${app.text.trim()}`;
  if (dryRun) { console.log(`WOULD APPEND to ${app.targetTopicKey} (+${app.text.length}ch)`); continue; }
  await db.collection('topicnotes').updateOne({ _id: doc._id }, { $set: { noteBn: newBody, updatedAt: new Date() } });
  console.log(`APPENDED to ${app.targetTopicKey} (+${app.text.length}ch, len ${(doc.noteBn || '').length} -> ${newBody.length})`);
}
await client.close();
console.log(failures ? `\nFAILURES: ${failures}` : '\nOK');
process.exit(failures ? 1 : 0);
