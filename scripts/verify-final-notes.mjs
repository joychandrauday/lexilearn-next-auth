// Final note-coverage verification (read-only):
// - held Batch 8/9 notes published with annotations in body
// - merges 89->62, 90->54 present; standalone docs gone
// - catch-all appendices present in hosts
// - 08 still draft; U+FFFD scan; totals
// - coverage accounting: every taxonomy topic dedicated or merged-mapped
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient } from 'mongodb';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
for (const line of fs.readFileSync(path.join(ROOT, '.env.local'), 'utf8').split(/\r?\n/)) {
  const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^"|"$/g, '');
}
const taxonomy = JSON.parse(fs.readFileSync(path.join(ROOT, 'lib', 'prepare', 'taxonomy.json'), 'utf8'));

// topicKey -> host topicKey (merged/appendix coverage, per review sheets + Joy decisions)
const MERGED_MAP = {
  'blood-relation-family': 'syllogism-logical-deduction',
  'coding-decoding': 'number-letter-series',
  'data-sufficiency': 'series-sequences-data-interpretation',
  'direction-distance': 'syllogism-logical-deduction',
  'other-bangladesh-affairs': 'institutions-infrastructure-current-affairs',
  'awards-sports-culture-personalities': 'sports-awards-books-personalities-general-knowledge',
  'bangladesh-bank-monetary-policy': 'economy-finance-markets',
  'sports-awards-books-personalities-banking-gk': 'sports-awards-books-personalities-general-knowledge',
  'climate-weather-atmosphere': 'bangladesh-geography-rivers',
  'environment-pollution-conservation': 'bangladesh-geography-rivers',
  'natural-hazards-disaster-management': 'bangladesh-geography-rivers',
  'resources-energy-agriculture': 'bangladesh-geography-rivers',
  'corruption-integrity-anti-corruption': 'good-governance-concepts-principles',
  'laws-policies-international-instruments': 'good-governance-concepts-principles',
  'public-administration-institutions': 'good-governance-concepts-principles',
  'current-affairs-recent-events': 'current-affairs',
  'analogy-classification': 'syllogism-logical-deduction',
  'other-english': 'grammar-tense-voice-narration',
  'other-math': 'quantitative-reasoning',
};

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();
let failures = 0;
const ok = (c, l, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${l}${d ? '  ' + d : ''}`); if (!c) failures++; };

const docs = await db.collection('topicnotes').find({}).toArray();
const byKey = new Map(docs.filter((d) => !d.categorySlug).map((d) => [d.topicKey, d]));

const PUBLISHED_NOW = [
  'banking-terms-instruments-operations', 'verbal-general-reasoning', 'other-general-knowledge',
  'other-bangla', 'world-history-wars', 'biology-plants-animals-microbes',
  'education-health-everyday-knowledge', 'ethics-concepts-theories-philosophers',
  'national-symbols-awards-personalities',
];
for (const k of PUBLISHED_NOW) ok(byKey.get(k)?.status === 'published', `${k} published`);
ok(byKey.get('geometry-mensuration-trigonometry')?.status === 'draft', '08 geometry stays draft');
ok(!byKey.has('current-affairs-recent-events'), '89 standalone doc removed (merged into 62)');
ok(!byKey.has('analogy-classification'), '90 standalone doc removed (merged into 54)');

const MARKERS = [
  ['banking-terms-instruments-operations', 'bank-combined-5-bank-cash-2025-q084'],
  ['verbal-general-reasoning', 'চিত্র-নির্ভর'],
  ['other-general-knowledge', '৫ম–৭ম'],
  ['other-bangla', 'Call it a day'],
  ['world-history-wars', 'bcs-44-2022-q012'],
  ['biology-plants-animals-microbes', 'bcs-43-2021-q093'],
  ['education-health-everyday-knowledge', 'ntrca-13-2016-college-q094'],
  ['ethics-concepts-theories-philosophers', 'Overlap (Note 49)'],
  ['national-symbols-awards-personalities', 'Overlap (Note 58)'],
  ['current-affairs', '(Note 89 সংযোজন)'],
  ['syllogism-logical-deduction', '(Note 90 সংযোজন)'],
  ['grammar-tense-voice-narration', 'পরিশিষ্ট: অন্যান্য ইংরেজি (Other) — বাক্য রূপান্তর ও verb-form'],
  ['analogy-sentence-completion', 'পরিশিষ্ট: অন্যান্য ইংরেজি (Other) — অর্থ ও সমার্থক'],
  ['institutions-infrastructure-current-affairs', 'পরিশিষ্ট: অন্যান্য বাংলাদেশ বিষয়াবলি (Other)'],
  ['quantitative-reasoning', 'পরিশিষ্ট: অন্যান্য গণিত (Other)'],
];
for (const [key, needle] of MARKERS) {
  ok(String(byKey.get(key)?.noteBn || '').includes(needle), `${key} marker: ${needle.slice(0, 44)}`);
}

const glitchy = docs.filter((d) => `${d.noteBn || ''}${(d.tricks || []).join('')}${(d.traps || []).join('')}`.includes('\uFFFD'));
ok(glitchy.length === 0, `U+FFFD scan across ${docs.length} notes`, glitchy.map((d) => d.topicKey).join(','));

const dedicated = new Set(docs.map((d) => d.topicKey));
const uncovered = taxonomy.topics.filter((t) => !dedicated.has(t.key) && !MERGED_MAP[t.key]);
ok(uncovered.length === 0, `coverage accounting: ${taxonomy.topics.length - uncovered.length}/${taxonomy.topics.length} covered (dedicated ${dedicated.size} + merged ${Object.keys(MERGED_MAP).length})`, uncovered.map((t) => t.key).join(','));
for (const [topic, host] of Object.entries(MERGED_MAP)) {
  ok(byKey.get(host)?.status === 'published', `merged host ${topic} -> ${host} published`);
}
const pub = docs.filter((d) => d.status === 'published').length;
const draft = docs.filter((d) => d.status === 'draft').length;
console.log(`\ntotals: published=${pub} draft=${draft} all=${docs.length}`);
await client.close();
console.log(failures ? `\nFAILURES: ${failures}` : '\nALL FINAL NOTE CHECKS PASSED');
process.exit(failures ? 1 : 0);
