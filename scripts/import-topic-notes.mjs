#!/usr/bin/env node
/**
 * Import OwlPrep topic-note drafts (Batch 1 + 2) into TopicNote.
 *
 * Source: ../owlprep-notes-all-60-drafts-2026-12-16/owlprep-note-*.md
 * Rules (publish pack §5):
 *  - Strip "(DRAFT …)" title suffix; exclude header blockquote metadata and
 *    any "Data note" / queue section from the published body.
 *  - Traps section -> traps[], Revision checklist -> tricks[], rest -> body.
 *  - Import as draft; ONLY Joy-approved notes are published:
 *    Batch 1: 01 03 04 05 06 09 10 · Batch 2: 11 13 15 19 20 (02/07/08/12/14/16/17/18 stay draft).
 *  - Idempotent upsert by (topicKey, categorySlug=null); never downgrades a
 *    published note; preserves previously linked resources.
 *  - Draft typo fix at import: Note 04 "discussed about the mater." -> "matter."
 *
 * Usage: node scripts/import-topic-notes.mjs [--dry-run] [--dir <path>] [--only=61,62,...]
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');
const argv = process.argv.slice(2);
const dryRun = argv.includes('--dry-run');
const dirFlag = argv.indexOf('--dir');
const NOTES_DIR = path.resolve(
  REPO_ROOT,
  dirFlag >= 0 && argv[dirFlag + 1] ? argv[dirFlag + 1] : '../owlprep-notes-all-60-drafts-2026-12-16'
);

const taxonomy = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'lib', 'prepare', 'taxonomy.json'), 'utf8'));
const topicByKey = new Map(taxonomy.topics.map((t) => [t.key, t]));

// note# -> { file, topicKey }
const NOTES = [
  { n: '01', file: 'owlprep-note-01-sahitya-lekhok-rochona-draft-2026-12-15.md', topicKey: 'literature-authors-works' },
  { n: '02', file: 'owlprep-note-02-algebra-sets-functions-draft-2026-12-15.md', topicKey: 'algebra-sets-functions' },
  { n: '03', file: 'owlprep-note-03-bangla-vocabulary-idioms-draft-2026-12-15.md', topicKey: 'vocabulary-idioms' },
  { n: '04', file: 'owlprep-note-04-english-parts-of-speech-draft-2026-12-15.md', topicKey: 'grammar-parts-of-speech-sentence-structure' },
  { n: '05', file: 'owlprep-note-05-english-analogy-sentence-completion-draft-2026-12-15.md', topicKey: 'analogy-sentence-completion' },
  { n: '06', file: 'owlprep-note-06-bangla-word-formation-draft-2026-12-16.md', topicKey: 'word-formation-sandhi-samas-prefix-suffix' },
  { n: '07', file: 'owlprep-note-07-bangla-grammar-sentence-draft-2026-12-16.md', topicKey: 'grammar-sentence' },
  { n: '08', file: 'owlprep-note-08-geometry-mensuration-trigonometry-draft-2026-12-16.md', topicKey: 'geometry-mensuration-trigonometry' },
  { n: '09', file: 'owlprep-note-09-number-system-arithmetic-draft-2026-12-16.md', topicKey: 'number-system-arithmetic-basics' },
  { n: '10', file: 'owlprep-note-10-bangla-phonetics-spelling-draft-2026-12-16.md', topicKey: 'phonetics-letters-spelling' },
  { n: '11', file: 'owlprep-note-11-english-synonym-antonym-draft-2026-12-16.md', topicKey: 'vocabulary-synonym-antonym' },
  { n: '12', file: 'owlprep-note-12-english-literature-draft-2026-12-16.md', topicKey: 'literature-authors-works-quotations' },
  { n: '13', file: 'owlprep-note-13-english-idioms-phrases-draft-2026-12-16.md', topicKey: 'vocabulary-idioms-phrases-one-word-substitution' },
  { n: '14', file: 'owlprep-note-14-gk-bangladesh-geography-society-draft-2026-12-16.md', topicKey: 'bangladesh-geography-society-culture' },
  { n: '15', file: 'owlprep-note-15-gk-bangladesh-history-liberation-draft-2026-12-16.md', topicKey: 'bangladesh-history-liberation-war' },
  { n: '16', file: 'owlprep-note-16-english-spelling-word-formation-draft-2026-12-16.md', topicKey: 'spelling-word-formation' },
  { n: '17', file: 'owlprep-note-17-gk-general-science-draft-2026-12-16.md', topicKey: 'general-science' },
  { n: '18', file: 'owlprep-note-18-gk-international-countries-organisations-draft-2026-12-16.md', topicKey: 'international-countries-organisations' },
  { n: '19', file: 'owlprep-note-19-english-tense-voice-narration-draft-2026-12-16.md', topicKey: 'grammar-tense-voice-narration' },
  { n: '20', file: 'owlprep-note-20-english-prepositions-draft-2026-12-16.md', topicKey: 'grammar-prepositions' },
  { n: '31', file: 'owlprep-note-31-banking-gk-international-draft-2026-12-16.md', topicKey: 'international-gk' },
  { n: '32', file: 'owlprep-note-32-bangladesh-economy-agriculture-industry-draft-2026-12-16.md', topicKey: 'economy-agriculture-industry' },
  { n: '37', file: 'owlprep-note-37-language-movement-liberation-war-draft-2026-12-16.md', topicKey: 'language-movement-liberation-war' },
  { n: '42', file: 'owlprep-note-42-ancient-medieval-bengal-draft-2026-12-16.md', topicKey: 'history-ancient-medieval-bengal' },
  { n: '48', file: 'owlprep-note-48-banking-finance-gk-draft-2026-12-16.md', topicKey: 'economy-finance-markets' },
  { n: '49', file: 'owlprep-note-49-ethics-values-governance-draft-2026-12-16.md', topicKey: 'good-governance-concepts-principles' },
  { n: '50', file: 'owlprep-note-50-bangladesh-geography-rivers-environment-draft-2026-12-16.md', topicKey: 'bangladesh-geography-rivers' },
  { n: '57', file: 'owlprep-note-57-ict-cyber-security-modern-tech-draft-2026-12-16.md', topicKey: 'cyber-security-emerging-technology' },
  { n: '43', file: 'owlprep-note-43-math-profit-loss-discount-draft-2026-12-16.md', topicKey: 'profit-loss-discount' },
  { n: '44', file: 'owlprep-note-44-math-time-work-draft-2026-12-16.md', topicKey: 'time-work-pipes' },
  { n: '45', file: 'owlprep-note-45-math-interest-draft-2026-12-16.md', topicKey: 'interest' },
  { n: '46', file: 'owlprep-note-46-math-speed-distance-draft-2026-12-16.md', topicKey: 'speed-distance-trains-boats' },
  { n: '47', file: 'owlprep-note-47-math-average-ages-draft-2026-12-16.md', topicKey: 'average-age-partnership' },
  { n: '51', file: 'owlprep-note-51-math-probability-permutation-draft-2026-12-16.md', topicKey: 'probability-permutation-combination' },
  { n: '52', file: 'owlprep-note-52-data-interpretation-sufficiency-draft-2026-12-16.md', topicKey: 'series-sequences-data-interpretation' },
  { n: '53', file: 'owlprep-note-53-ict-database-programming-draft-2026-12-16.md', topicKey: 'data-database-programming' },
  { n: '58', file: 'owlprep-note-58-gk-sports-awards-draft-2026-12-16.md', topicKey: 'sports-awards-books-personalities-general-knowledge' },
  { n: '33', file: 'owlprep-note-33-global-politics-diplomacy-draft-2026-12-16.md', topicKey: 'global-politics-diplomacy' },
  { n: '34', file: 'owlprep-note-34-science-physics-draft-2026-12-16.md', topicKey: 'physics' },
  { n: '36', file: 'owlprep-note-36-ict-software-os-programming-draft-2026-12-16.md', topicKey: 'software-operating-system-applications' },
  { n: '38', file: 'owlprep-note-38-analytical-number-series-coding-draft-2026-12-16.md', topicKey: 'number-letter-series' },
  { n: '41', file: 'owlprep-note-41-science-biology-draft-2026-12-16.md', topicKey: 'biology-human-body-health' },
  { n: '54', file: 'owlprep-note-54-mental-ability-syllogism-ranking-draft-2026-12-16.md', topicKey: 'syllogism-logical-deduction' },
  { n: '55', file: 'owlprep-note-55-world-geography-draft-2026-12-16.md', topicKey: 'world-geography' },
  { n: '56', file: 'owlprep-note-56-math-lcm-hcf-divisibility-draft-2026-12-16.md', topicKey: 'lcm-hcf-divisibility' },
  { n: '21', file: 'owlprep-note-21-gk-constitution-government-draft-2026-12-16.md', topicKey: 'bangladesh-constitution-government-institutions' },
  { n: '22', file: 'owlprep-note-22-ict-hardware-devices-draft-2026-12-16.md', topicKey: 'hardware-devices' },
  { n: '24', file: 'owlprep-note-24-international-organisations-draft-2026-12-16.md', topicKey: 'international-organisations' },
  { n: '28', file: 'owlprep-note-28-banking-gk-bangladesh-draft-2026-12-16.md', topicKey: 'bangladesh-gk' },
  { n: '30', file: 'owlprep-note-30-international-countries-capitals-geography-draft-2026-12-16.md', topicKey: 'countries-capitals-world-geography' },
  // Batch 7 (61-70) lives in ../owlprep-notes-61-70-drafts-2026-12-16 — run with --dir + --only.
  { n: '61', file: 'owlprep-note-61-english-articles-determiners-agreement-draft-2026-12-16.md', topicKey: 'grammar-articles-determiners-agreement' },
  { n: '62', file: 'owlprep-note-62-current-affairs-bank-draft-2026-12-16.md', topicKey: 'current-affairs' },
  { n: '63', file: 'owlprep-note-63-ict-technology-gk-draft-2026-12-16.md', topicKey: 'ict-technology' },
  { n: '64', file: 'owlprep-note-64-bangla-literature-history-periodicals-poetics-draft-2026-12-16.md', topicKey: 'literature-history-periodicals-poetics' },
  { n: '65', file: 'owlprep-note-65-international-history-politics-current-affairs-draft-2026-12-16.md', topicKey: 'international-history-politics-current-affairs' },
  { n: '66', file: 'owlprep-note-66-quantitative-reasoning-draft-2026-12-16.md', topicKey: 'quantitative-reasoning' },
  { n: '67', file: 'owlprep-note-67-population-society-culture-draft-2026-12-16.md', topicKey: 'population-society-culture' },
  { n: '68', file: 'owlprep-note-68-values-professional-ethics-draft-2026-12-16.md', topicKey: 'values-professional-ethics' },
  { n: '69', file: 'owlprep-note-69-geography-environment-bangladesh-draft-2026-12-16.md', topicKey: 'geography-environment-of-bangladesh' },
  { n: '70', file: 'owlprep-note-70-number-system-digital-logic-draft-2026-12-16.md', topicKey: 'number-system-digital-logic' },
  // Batch 8 (71-80) lives in ../owlprep-notes-71-80-drafts-2026-12-16 — run with --dir + --only.
  { n: '71', file: 'owlprep-note-71-banking-terms-instruments-operations-draft-2026-12-16.md', topicKey: 'banking-terms-instruments-operations' },
  { n: '72', file: 'owlprep-note-72-science-ict-technology-bank-draft-2026-12-16.md', topicKey: 'science-ict-technology' },
  { n: '73', file: 'owlprep-note-73-verbal-general-reasoning-draft-2026-12-16.md', topicKey: 'verbal-general-reasoning' },
  { n: '74', file: 'owlprep-note-74-institutions-infrastructure-current-affairs-draft-2026-12-16.md', topicKey: 'institutions-infrastructure-current-affairs' },
  { n: '75', file: 'owlprep-note-75-other-general-knowledge-draft-2026-12-16.md', topicKey: 'other-general-knowledge' },
  { n: '76', file: 'owlprep-note-76-other-bangla-draft-2026-12-16.md', topicKey: 'other-bangla' },
  { n: '77', file: 'owlprep-note-77-clock-calendar-mirror-draft-2026-12-16.md', topicKey: 'clock-calendar-mirror' },
  { n: '78', file: 'owlprep-note-78-world-history-wars-draft-2026-12-16.md', topicKey: 'world-history-wars' },
  { n: '79', file: 'owlprep-note-79-biology-plants-animals-microbes-draft-2026-12-16.md', topicKey: 'biology-plants-animals-microbes' },
  { n: '80', file: 'owlprep-note-80-abbreviations-full-forms-draft-2026-12-16.md', topicKey: 'abbreviations-full-forms' },
  // Batch 9 (81-90) lives in ../owlprep-notes-81-90-drafts-2026-12-16 — run with --dir + --only.
  { n: '81', file: 'owlprep-note-81-global-economy-trade-development-draft-2026-12-16.md', topicKey: 'global-economy-trade-development' },
  { n: '82', file: 'owlprep-note-82-environment-climate-global-issues-draft-2026-12-16.md', topicKey: 'environment-climate-global-issues' },
  { n: '83', file: 'owlprep-note-83-environment-climate-disaster-draft-2026-12-16.md', topicKey: 'environment-climate-disaster' },
  { n: '84', file: 'owlprep-note-84-education-health-everyday-draft-2026-12-16.md', topicKey: 'education-health-everyday-knowledge' },
  { n: '85', file: 'owlprep-note-85-ethics-concepts-theories-philosophers-draft-2026-12-16.md', topicKey: 'ethics-concepts-theories-philosophers' },
  { n: '86', file: 'owlprep-note-86-national-symbols-awards-personalities-draft-2026-12-16.md', topicKey: 'national-symbols-awards-personalities' },
  { n: '87', file: 'owlprep-note-87-earth-space-astronomy-draft-2026-12-16.md', topicKey: 'earth-space-astronomy' },
  { n: '88', file: 'owlprep-note-88-everyday-science-inventions-technology-draft-2026-12-16.md', topicKey: 'everyday-science-inventions-technology' },
  { n: '89', file: 'owlprep-note-89-current-affairs-recent-events-draft-2026-12-16.md', topicKey: 'current-affairs-recent-events' },
  { n: '90', file: 'owlprep-note-90-analogy-classification-draft-2026-12-16.md', topicKey: 'analogy-classification' },
  // 59/60 MULTI-TOPIC merges handled separately below (Joy decision 2026-12-16):
];
const PUBLISH = new Set(['01', '03', '04', '05', '06', '09', '10', '11', '13', '15', '19', '20', '42', '43', '45', '46', '51', '53', '33', '34', '36', '38', '41', '54', '55', '44', '47', '52', '58', '56', '22', '24', '28', '30', '31', '32', '37', '48', '49', '50', '61', '63', '64', '66', '68', '70', '62', '65', '67', '69', '72', '74', '77', '80', '81', '82', '83', '87', '88', '71', '73', '75', '76', '78', '79', '84', '85', '86']);

// --only=61,62,... limits a run to those notes (single importer, same lock).
const onlyArg = argv.find((a) => a.startsWith('--only='));
const ONLY = onlyArg ? new Set(onlyArg.slice('--only='.length).split(',').map((s) => s.trim()).filter(Boolean)) : null;
const ACTIVE_NOTES = ONLY ? NOTES.filter((n) => ONLY.has(n.n)) : NOTES;

// Joy mapping decisions: 59 merges into Note 01's topic; 60 into Note 11's topic.
// Batch 9 small topics merge (Joy decision 2026-12-16): 89 -> Note 62 topic,
// 90 -> Note 54 topic. merge.dir (absolute) overrides NOTES_DIR per entry.
const MERGES = [
  { n: '59', file: 'owlprep-note-59-bangla-literature-modern-draft-2026-12-16.md', topicKey: 'literature-authors-works', heading: 'আধুনিক যুগ — গভীর অংশ (Note 59 সংযোজন)' },
  { n: '60', file: 'owlprep-note-60-english-vocabulary-bank-draft-2026-12-16.md', topicKey: 'vocabulary-synonym-antonym', heading: 'ব্যাংক শব্দভাণ্ডার (Note 60 সংযোজন)' },
  { n: '89', file: 'owlprep-note-89-current-affairs-recent-events-draft-2026-12-16.md', topicKey: 'current-affairs', heading: 'সাম্প্রতিক ঘটনাবলি (Note 89 সংযোজন)', dir: path.resolve(REPO_ROOT, '..', 'owlprep-notes-81-90-drafts-2026-12-16') },
  { n: '90', file: 'owlprep-note-90-analogy-classification-draft-2026-12-16.md', topicKey: 'syllogism-logical-deduction', heading: 'সাদৃশ্য ও শ্রেণিবিভাগ (Note 90 সংযোজন)', dir: path.resolve(REPO_ROOT, '..', 'owlprep-notes-81-90-drafts-2026-12-16') },
];

const TYPO_FIXES = [
  ['discussed about the mater.', 'discussed about the matter.'],
];

function cleanLine(line) {
  return line
    .replace(/^#{2,3}\s+/, '')
    .replace(/\*\*/g, '')
    .trimEnd();
}

function parseDraft(text) {
  const lines = text.split(/\r?\n/);
  // Title (unused downstream; topic label is canonical)
  const title = (lines[0] || '')
    .replace(/^#\s+.*—\s*/, '')
    .replace(/\s*\(DRAFT.*$/, '')
    .trim();

  // Split into sections by ## headings; drop leading blockquote metadata.
  const sections = []; // {heading, lines[]}
  let current = { heading: null, lines: [] };
  let seenHeading = false;
  for (const raw of lines.slice(1)) {
    const h = raw.match(/^##\s+(.*)$/);
    if (h) {
      if (current.heading !== null || current.lines.some((l) => l.trim())) sections.push(current);
      current = { heading: h[1].trim(), lines: [] };
      seenHeading = true;
      continue;
    }
    if (!seenHeading && raw.trim().startsWith('>')) continue; // header metadata
    current.lines.push(raw);
  }
  sections.push(current);

  const bodyParts = [];
  const traps = [];
  const tricks = [];
  for (const sec of sections) {
    if (sec.heading === null) {
      // Preamble before first heading: keep non-blockquote text
      const kept = sec.lines.filter((l) => !l.trim().startsWith('>') && l.trim() !== '---');
      if (kept.join('').trim()) bodyParts.push(kept.map(cleanLine).join('\n').trim());
      continue;
    }
    if (/queue|data note/i.test(sec.heading)) continue; // internal only
    // Drop blockquote blocks that are data notes (contain "Data note")
    const kept = [];
    let block = [];
    const flush = () => {
      if (block.length && !block.join('\n').includes('Data note')) kept.push(...block);
      block = [];
    };
    for (const l of sec.lines) {
      if (l.trim().startsWith('>')) block.push(l);
      else { flush(); kept.push(l); }
    }
    flush();

    if (/ফাঁদ|trap/i.test(sec.heading)) {
      for (const l of kept) {
        const t = l.replace(/^\s*-\s*/, '').trim();
        if (t) traps.push(cleanLine(t));
      }
      continue;
    }
    if (/revision checklist/i.test(sec.heading)) {
      for (const l of kept) {
        const t = l.replace(/^\s*-\s*\[\s*\]\s*/, '').trim();
        if (t) tricks.push(cleanLine(t));
      }
      continue;
    }
    const cleaned = [sec.heading, ...kept]
      .map(cleanLine)
      .join('\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
    if (cleaned) bodyParts.push(cleaned);
  }

  let noteBn = bodyParts.join('\n\n');
  for (const [from, to] of TYPO_FIXES) noteBn = noteBn.split(from).join(to);
  // Drop any remaining lines containing U+FFFD glitch chars (broken-letter meta lines).
  const deglitch = (arr) => arr.map((s) => s.split('\n').filter((l) => !l.includes('\uFFFD')).join('\n'));
  noteBn = deglitch([noteBn])[0];
  return { title, noteBn, traps: traps.filter((t) => !t.includes('\uFFFD')), tricks: tricks.filter((t) => !t.includes('\uFFFD')) };
}

function loadEnvLocal() {
  const envPath = path.join(REPO_ROOT, '.env.local');
  if (!fs.existsSync(envPath)) return;
  for (const line of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
    const m = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
    if (!m) continue;
    let value = m[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) value = value.slice(1, -1);
    if (!process.env[m[1]]) process.env[m[1]] = value;
  }
}

// Validate mapping first
for (const note of ACTIVE_NOTES) {
  if (!topicByKey.has(note.topicKey)) {
    console.error(`UNKNOWN topicKey for note ${note.n}: ${note.topicKey}`);
    process.exit(1);
  }
  if (!fs.existsSync(path.join(NOTES_DIR, note.file))) {
    console.error(`MISSING draft file for note ${note.n}: ${note.file}`);
    process.exit(1);
  }
}
console.log(`Notes dir: ${NOTES_DIR}`);
console.log(`Plan: import ${ACTIVE_NOTES.length} drafts; publish approved: ${[...PUBLISH].join(', ')}${dryRun ? ' (DRY RUN)' : ''}`);

const parsed = ACTIVE_NOTES.map((note) => {
  const topic = topicByKey.get(note.topicKey);
  const raw = fs.readFileSync(path.join(NOTES_DIR, note.file), 'utf8');
  const glitches = (raw.match(/\uFFFD/g) || []).length;
  if (glitches > 0) console.log(`  !! Note ${note.n}: ${glitches} U+FFFD glitch char(s) in draft — needs manual fix`);
  const draft = parseDraft(raw);
  return { ...note, topic, glitches, ...draft };
});
for (const p of parsed) {
  console.log(`  ${p.n} ${p.topicKey} -> body=${p.noteBn.length}ch traps=${p.traps.length} tricks=${p.tricks.length} status=${PUBLISH.has(p.n) ? 'PUBLISH' : 'draft'} title="${p.title}"`);
}
if (dryRun) {
  console.log('Dry run: nothing written.');
  process.exit(0);
}

loadEnvLocal();
if (!process.env.MONGODB_URI) {
  console.error('MONGODB_URI missing');
  process.exit(1);
}
await mongoose.connect(process.env.MONGODB_URI);
console.log(`Connected: ${mongoose.connection.name}`);

// Single-importer lock: refuse to run against a fresh foreign lock.
{
  const lock = await mongoose.connection.db.collection('adminsettings').findOne({ key: 'topicnote_import_lock' });
  const raw = String(lock?.value || '');
  const ts = Date.parse(raw.split(':').pop() || '');
  if (raw && !raw.startsWith('opencode-batch5-publish') && Number.isFinite(ts) && Date.now() - ts < 15 * 60 * 1000) {
    console.error(`ABORT: fresh importer lock held by ${raw} — pause the parallel importer first (or wait 15 min).`);
    await mongoose.disconnect();
    process.exit(2);
  }
  console.log(`Importer lock: ${raw || 'none'} (proceeding as lock holder).`);
}

const TopicNote = mongoose.models.TopicNote ||
  mongoose.model('TopicNote', new mongoose.Schema({
    topicKey: String, categorySlug: { type: String, default: null }, noteBn: String,
    tricks: [String], traps: [String], linkedResources: [], status: String,
  }, { timestamps: true, collection: 'topicnotes' }));
const QB = mongoose.models.QuestionBankItem ||
  mongoose.model('QuestionBankItem', new mongoose.Schema({}, { collection: 'questionbankitems', strict: false }));

for (const p of parsed) {
  const existing = await TopicNote.findOne({ topicKey: p.topicKey, categorySlug: null }).lean();
  const resources = new Map();
  for (const r of existing?.linkedResources || []) resources.set(r.url, r);
  // (drafts carry no resource links in body parse; preserve existing seed links)
  const status = PUBLISH.has(p.n) ? 'published' : existing?.status === 'published' ? 'published' : 'draft';
  await TopicNote.updateOne(
    { topicKey: p.topicKey, categorySlug: null },
    {
      $set: {
        noteBn: p.noteBn,
        tricks: p.tricks,
        traps: p.traps,
        linkedResources: [...resources.values()],
        status,
      },
      $setOnInsert: { topicKey: p.topicKey, categorySlug: null },
    },
    { upsert: true }
  );
  const lowUnreviewed = await QB.countDocuments({
    subjectCanonical: p.topic.subjectKey ? taxonomy.subjects.find((s) => s.key === p.topic.subjectKey)?.canonical : '',
    topicCanonical: p.topic.canonical,
    confidence: 'low',
    $or: [{ confidenceReviewedAt: null }, { confidenceReviewedAt: { $exists: false } }],
  });
  console.log(`  ${p.n} ${p.topicKey}: ${status.toUpperCase()} (low-unreviewed in topic: ${lowUnreviewed})`);
}

// ---- Multi-topic merges (59 -> 01 topic, 60 -> 11 topic): append + dedupe ----
function dedupeLines(existingBody, appendBody) {
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  const seen = new Set(existingBody.split('\n').map(norm).filter(Boolean));
  const kept = [];
  for (const line of appendBody.split('\n')) {
    const k = norm(line);
    if (k && seen.has(k)) continue;
    if (k) seen.add(k);
    kept.push(line);
  }
  return kept.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
for (const merge of MERGES.filter((m) => !ONLY || ONLY.has(m.n))) {
  const file = path.join(merge.dir || NOTES_DIR, merge.file);
  if (!fs.existsSync(file)) { console.log(`  MERGE ${merge.n}: file missing — skipped`); continue; }
  const rawText = fs.readFileSync(file, 'utf8');
  const glitches = (rawText.match(/\uFFFD/g) || []).length;
  const parsedMerge = parseDraft(rawText);
  const doc = await TopicNote.findOne({ topicKey: merge.topicKey, categorySlug: null });
  if (!doc) { console.log(`  MERGE ${merge.n}: target note not found for ${merge.topicKey} — skipped`); continue; }
  const alreadyMerged = String(doc.noteBn || '').includes(`(Note ${merge.n} সংযোজন)`);
  if (alreadyMerged) { console.log(`  MERGE ${merge.n} -> ${merge.topicKey}: already merged, skipping (idempotent)`); continue; }
  const appended = dedupeLines(String(doc.noteBn || ''), parsedMerge.noteBn);
  const newBody = `${String(doc.noteBn || '').trim()}\n\n${merge.heading}\n\n${appended}`;
  const unionList = (existing, extra) => [...new Set([...(existing || []), ...extra].map((s) => String(s).trim()).filter(Boolean))];
  const fatalistBefore = (String(doc.noteBn || '').match(/Fatalist/gi) || []).length;
  await TopicNote.updateOne(
    { _id: doc._id },
    { $set: { noteBn: newBody, traps: unionList(doc.traps, parsedMerge.traps), tricks: unionList(doc.tricks, parsedMerge.tricks) } }
  );
  const fatalistAfter = (newBody.match(/Fatalist/gi) || []).length;
  console.log(`  MERGE ${merge.n} -> ${merge.topicKey}: appended ${appended.length}ch (glitches in source: ${glitches}), Fatalist mentions ${fatalistBefore} -> ${fatalistAfter}`);
}

const publishedCount = await TopicNote.countDocuments({ status: 'published' });
console.log(`\nDone. Published notes in DB now: ${publishedCount}. Re-running updates drafts, never duplicates, never downgrades published.`);
await mongoose.disconnect();
