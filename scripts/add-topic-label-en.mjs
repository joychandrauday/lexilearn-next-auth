#!/usr/bin/env node
/**
 * Add labelEn (= canonical cleaned) to every subject/topic in
 * lib/prepare/taxonomy.json. Idempotent. labelBn is preserved.
 * User-facing topic names switch to labelEn (Joy decision 2026-12-16:
 * all topic names in English, including Bank Math topics).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const file = path.join(ROOT, 'lib', 'prepare', 'taxonomy.json');
const data = JSON.parse(fs.readFileSync(file, 'utf8'));
const clean = (s) => String(s || '').replace(/\s+/g, ' ').trim();

let changed = 0;
for (const s of data.subjects) {
  const en = clean(s.canonical);
  if (s.labelEn !== en) { s.labelEn = en; changed++; }
}
for (const t of data.topics) {
  const en = clean(t.canonical);
  if (!en) { console.error(`MISSING canonical for topic ${t.key}`); process.exit(1); }
  if (t.labelEn !== en) { t.labelEn = en; changed++; }
}
fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n', 'utf8');
console.log(`taxonomy.json updated: ${changed} labelEn values set (${data.subjects.length} subjects, ${data.topics.length} topics)`);
