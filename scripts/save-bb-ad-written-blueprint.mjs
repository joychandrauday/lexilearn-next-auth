#!/usr/bin/env node
/**
 * Save the BB AD (General) WRITTEN blueprint (v1) to DB from the official
 * Bangladesh Bank syllabus notice text fetched from
 * https://erecruitment.bb.org.bd/career/20260504_bb_38.pdf (Notice 38/2026,
 * 04 May 2026; fetched via browser 2026-12-16 — the PDF prints NO written
 * duration, so durationMinutes stays 0 and no duration is claimed).
 *
 * Written table in that notice (Total 200):
 *   Focus Writing in English 30 · Focus Writing in Bangla 30 ·
 *   General Knowledge 10 · Mathematics (SSC) 30 · Bangla→English Translation 20 ·
 *   Analytical Reasoning/Critical Thinking/Argumentative Writing 40 ·
 *   Bangla Grammar 10 · English Language Proficiency 20 ·
 *   Financial and Banking Knowledge 10
 *
 * Mirrors lib/prepare/seed-data.json (bb-ad-written). Idempotent upsert by
 * (trackSlug, version); refuses to diverge if an existing v1 differs.
 * Usage: node scripts/save-bb-ad-written-blueprint.mjs [--dry-run]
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

const DOC = {
  kind: 'written',
  trackSlug: 'bb-ad-written',
  categorySlug: 'bank',
  version: 1,
  effectiveFrom: new Date('2026-05-04'),
  totalMarks: 200,
  totalQuestions: 0,
  durationMinutes: 0,
  negativeMark: 0,
  passMark: null,
  subjects: [
    { subjectKey: 'focus-writing-english', labelBn: 'Focus Writing in English', marks: 30, questionCount: 0, topicSubjectKeys: ['english'] },
    { subjectKey: 'focus-writing-bangla', labelBn: 'Focus Writing in Bangla', marks: 30, questionCount: 0, topicSubjectKeys: ['bangla'] },
    { subjectKey: 'general-knowledge', labelBn: 'General Knowledge', marks: 10, questionCount: 0, topicSubjectKeys: ['general-knowledge'] },
    { subjectKey: 'math', labelBn: 'Mathematics (SSC Level)', marks: 30, questionCount: 0, topicSubjectKeys: ['math'] },
    { subjectKey: 'translation-bn-en', labelBn: 'Bangla to English Translation', marks: 20, questionCount: 0, topicSubjectKeys: ['english'] },
    { subjectKey: 'analytical-writing', labelBn: 'Analytical Reasoning, Critical Thinking and Argumentative Writing', marks: 40, questionCount: 0, topicSubjectKeys: ['mental-ability'] },
    { subjectKey: 'bangla-grammar', labelBn: 'বাংলা ব্যাকরণ', marks: 10, questionCount: 0, topicSubjectKeys: ['bangla'] },
    { subjectKey: 'english-proficiency', labelBn: 'English Language Proficiency', marks: 20, questionCount: 0, topicSubjectKeys: ['english'] },
    { subjectKey: 'banking-gk', labelBn: 'Financial and Banking Knowledge', marks: 10, questionCount: 0, topicSubjectKeys: ['banking-gk'] },
  ],
  sourceName: 'Bangladesh Bank — Assistant Director Syllabus Notice 38/2026 (erecruitment.bb.org.bd)',
  sourceUrl: 'https://erecruitment.bb.org.bd/career/20260504_bb_38.pdf',
  sourceNoteBn: 'বাংলাদেশ ব্যাংক বিজ্ঞপ্তি নং ৩৮/২০২৬ (০৪ মে ২০২৬)-এর Written Test টেবিল অনুযায়ী মোট ২০০ নম্বর (যাচাই: ১৬ ডিসেম্বর ২০২৬, অফিসিয়াল PDF সরাসরি পড়া হয়েছে)। বিজ্ঞপ্তিতে লিখিত পরীক্ষার সময়সীমা ছাপা নেই — তাই এখানে কোনো সময় দাবি করা হয়নি। অন্য ব্যাংক/সমন্বিত নিয়োগের লিখিত প্যাটার্ন আলাদা হতে পারে।',
  lastCheckedAt: new Date('2026-12-16'),
  isCurrent: true,
};

const sum = DOC.subjects.reduce((s, x) => s + x.marks, 0);
if (sum !== DOC.totalMarks) { console.error(`marks sum ${sum} != ${DOC.totalMarks}`); process.exit(1); }

const client = new MongoClient(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 20000 });
await client.connect();
const db = client.db();
const existing = await db.collection('blueprints').findOne({ trackSlug: DOC.trackSlug, version: DOC.version });
if (existing) {
  const sameSubjects = JSON.stringify(existing.subjects?.map((s) => [s.subjectKey, s.marks])) ===
    JSON.stringify(DOC.subjects.map((s) => [s.subjectKey, s.marks]));
  if (!sameSubjects) { console.error('REFUSING: existing v1 subjects differ — bump version instead'); process.exit(1); }
  console.log('existing v1 identical subjects; refreshing source fields');
}
if (dryRun) {
  console.log(`WOULD UPSERT ${DOC.trackSlug} v${DOC.version} marks=${DOC.totalMarks} subjects=${DOC.subjects.map((s) => s.subjectKey + ':' + s.marks).join(', ')}`);
} else {
  await db.collection('blueprints').updateOne(
    { trackSlug: DOC.trackSlug, version: DOC.version },
    { $set: { ...DOC, updatedAt: new Date() }, $setOnInsert: { createdAt: new Date() } },
    { upsert: true }
  );
  // keep ExamTrack in sync (app reads tracks from seed-data; DB mirror for seed-prepare parity)
  await db.collection('examtracks').updateOne(
    { slug: DOC.trackSlug },
    { $set: { categorySlug: 'bank', slug: DOC.trackSlug, labelBn: 'বাংলাদেশ ব্যাংক সহকারী পরিচালক (AD) লিখিত', stage: 'written' } },
    { upsert: true }
  ).catch(() => {});
  console.log(`SAVED ${DOC.trackSlug} v${DOC.version}`);
}
const check = await db.collection('blueprints').findOne({ trackSlug: DOC.trackSlug, isCurrent: true });
console.log(`verify: kind=${check?.kind} marks=${check?.totalMarks} src=${check?.sourceUrl} checked=${check?.lastCheckedAt?.toISOString().slice(0, 10)}`);
await client.close();
console.log('DONE');
