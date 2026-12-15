#!/usr/bin/env node
/**
 * Generate lib/prepare/taxonomy.json from the question bank's topic map.
 *
 * Source: reports/topic-map.jsonl in the bank dir (subject+topic per question,
 * with confidence). Output: 12 canonical subjects and 104 subject×topic pairs
 * ("Other" exists under several subjects, so topic identity is the pair).
 *
 * Topic keys are slugified canonical topic names; when the same topic name
 * exists under more than one subject (e.g. "Other", "Sports, Awards..."),
 * every colliding key gets a `-<subjectKey>` suffix so keys stay unique.
 *
 * Usage:
 *   node scripts/generate-prepare-taxonomy.mjs [--bank-dir <path>]
 * Default bank dir: data/question-bank, else a sibling owlprep-question-bank dir
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

const SUBJECTS = [
  { key: 'bangla', canonical: 'Bangla', labelBn: 'বাংলা' },
  { key: 'english', canonical: 'English', labelBn: 'ইংরেজি' },
  { key: 'math', canonical: 'Mathematics', labelBn: 'গণিত' },
  { key: 'mental-ability', canonical: 'Mental Ability & Analytical', labelBn: 'মেধা ও বিশ্লেষণী দক্ষতা' },
  { key: 'bangladesh-affairs', canonical: 'Bangladesh Affairs', labelBn: 'বাংলাদেশ বিষয়াবলি' },
  { key: 'international-affairs', canonical: 'International Affairs', labelBn: 'আন্তর্জাতিক বিষয়াবলি' },
  { key: 'general-knowledge', canonical: 'General Knowledge', labelBn: 'সাধারণ জ্ঞান' },
  { key: 'banking-gk', canonical: 'Banking & GK', labelBn: 'ব্যাংকিং ও সাধারণ জ্ঞান' },
  { key: 'ict', canonical: 'ICT', labelBn: 'তথ্য ও যোগাযোগ প্রযুক্তি' },
  { key: 'general-science', canonical: 'General Science', labelBn: 'সাধারণ বিজ্ঞান' },
  { key: 'geography-environment', canonical: 'Geography & Environment', labelBn: 'ভূগোল ও পরিবেশ' },
  { key: 'ethics-governance', canonical: 'Ethics & Governance', labelBn: 'নৈতিকতা ও সুশাসন' },
];

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[()]/g, ' ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function findBankDir() {
  const flag = process.argv.indexOf('--bank-dir');
  if (flag >= 0 && process.argv[flag + 1]) return path.resolve(REPO_ROOT, process.argv[flag + 1]);
  const primary = path.join(REPO_ROOT, 'data', 'question-bank');
  if (fs.existsSync(path.join(primary, 'reports', 'topic-map.jsonl'))) return primary;
  const parent = path.resolve(REPO_ROOT, '..');
  for (const entry of fs.readdirSync(parent)) {
    const candidate = path.join(parent, entry, 'question-bank');
    if (fs.existsSync(path.join(candidate, 'reports', 'topic-map.jsonl'))) return candidate;
  }
  throw new Error('topic-map.jsonl not found. Pass --bank-dir <path>.');
}

const bankDir = findBankDir();
const topicMapFile = path.join(bankDir, 'reports', 'topic-map.jsonl');
const labels = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'lib', 'question-bank-topics.json'), 'utf8'));

const pairs = new Map(); // `${subject}\n${topic}` -> {subject, topic, count}
for (const line of fs.readFileSync(topicMapFile, 'utf8').split(/\r?\n/)) {
  if (!line.trim()) continue;
  const row = JSON.parse(line);
  const id = `${row.subject}\n${row.topic}`;
  const entry = pairs.get(id) || { subject: row.subject, topic: row.topic, count: 0 };
  entry.count += 1;
  pairs.set(id, entry);
}

// Collision detection on slugified topic names (across subjects).
const bySlug = new Map();
for (const p of pairs.values()) {
  const slug = slugify(p.topic);
  if (!bySlug.has(slug)) bySlug.set(slug, new Set());
  bySlug.get(slug).add(p.subject);
}

const subjectKeyByCanonical = new Map(SUBJECTS.map((s) => [s.canonical, s.key]));
const topics = [];
for (const s of SUBJECTS) {
  const mine = [...pairs.values()]
    .filter((p) => p.subject === s.canonical)
    .sort((a, b) => a.topic.localeCompare(b.topic));
  mine.forEach((p, i) => {
    const base = slugify(p.topic);
    const key = bySlug.get(base).size > 1 ? `${base}-${s.key}` : base;
    topics.push({
      key,
      slug: key,
      subjectKey: s.key,
      canonical: p.topic,
      labelBn: labels[p.topic] || p.topic,
      order: i + 1,
    });
  });
}

if (topics.some((t) => !labels[t.canonical])) {
  console.error('Missing Bangla labels for:', topics.filter((t) => !labels[t.canonical]).map((t) => t.canonical));
  process.exit(1);
}
if (new Set(topics.map((t) => t.key)).size !== topics.length) {
  console.error('Duplicate topic keys generated - aborting.');
  process.exit(1);
}

const out = {
  subjects: SUBJECTS.map((s, i) => ({ key: s.key, canonical: s.canonical, labelBn: s.labelBn, order: i + 1 })),
  topics,
};
const outPath = path.join(REPO_ROOT, 'lib', 'prepare', 'taxonomy.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log(`Wrote ${outPath}: ${out.subjects.length} subjects, ${topics.length} topics.`);
