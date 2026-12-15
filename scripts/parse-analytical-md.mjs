#!/usr/bin/env node
/**
 * Parse Joy's Analytical practice markdown (25 headed questions) into the
 * importer JSON format consumed by scripts/import-analytical-practice.mjs.
 *
 * Source format per question:
 *   ### N. <Type>
 *   <stem lines>
 *   A. … B. … C. … D. …        (one line, or one option per line)
 *   **Answer: X** — <Bangla explanation>
 *
 * Topic mapping: heading type -> prepare taxonomy topicKey under
 * mental-ability (lib/prepare/taxonomy.json). Unknown type = hard error.
 *
 * Usage: node scripts/parse-analytical-md.mjs <input.md> <output.json>
 */
import fs from 'node:fs';
import path from 'node:path';

const [input, output] = process.argv.slice(2);
if (!input || !output) { console.error('Usage: node scripts/parse-analytical-md.mjs <input.md> <output.json>'); process.exit(2); }

const TOPIC_BY_TYPE = {
  'Syllogism': 'syllogism-logical-deduction',
  'Assumption': 'verbal-general-reasoning',
  'Weaken': 'verbal-general-reasoning',
  'Inference': 'verbal-general-reasoning',
  'Data sufficiency': 'data-sufficiency',
  'Ranking': 'ranking-order-seating-puzzle',
  'Ordering': 'ranking-order-seating-puzzle',
  'Inequality': 'ranking-order-seating-puzzle',
  'Dictionary order': 'verbal-general-reasoning',
  'Blood relation': 'blood-relation-family',
  'Direction': 'direction-distance',
  'Set overlap': 'quantitative-reasoning',
  'Heads and legs': 'quantitative-reasoning',
  'Painted cube': 'quantitative-reasoning',
  'Truth-teller / liar': 'verbal-general-reasoning',
  'Clock angle': 'clock-calendar-mirror',
  'Mirror clock': 'clock-calendar-mirror',
  'Calendar': 'clock-calendar-mirror',
  'Number series': 'number-letter-series',
  'Letter series': 'number-letter-series',
  'Coding': 'coding-decoding',
  'Odd one out': 'analogy-classification',
  'Seating': 'ranking-order-seating-puzzle',
  'Age puzzle': 'quantitative-reasoning',
};

const text = fs.readFileSync(path.resolve(input), 'utf8').replace(/^\uFEFF/, '');
const headingRe = /^###\s+(\d+)\.\s*(.+?)\s*\n/gm;
const headings = [...text.matchAll(headingRe)];
if (!headings.length) { console.error('No ### N. sections found'); process.exit(1); }
const sections = headings.map((h, i) => {
  const bodyStart = h.index + h[0].length;
  const bodyEnd = i + 1 < headings.length ? headings[i + 1].index : text.length;
  return [h, h[1], h[2], text.slice(bodyStart, bodyEnd)];
});

const items = [];
const errors = [];
for (const m of sections) {
  const [, numStr, typeRaw, body] = m;
  const num = Number(numStr);
  const type = typeRaw.trim();
  const topicKey = TOPIC_BY_TYPE[type];
  if (!topicKey) { errors.push(`Q${num}: unknown type "${type}"`); continue; }

  const ansMatch = body.match(/\*\*Answer:\s*([A-D])\*\*\s*—\s*([\s\S]*?)\s*$/);
  if (!ansMatch) { errors.push(`Q${num}: answer/explanation not found`); continue; }
  const [, letter, explanationRaw] = ansMatch;
  const before = body.slice(0, ansMatch.index);

  // Options: first standalone "A." marker starts the option block.
  const aIdx = before.search(/(?:^|\s)A\.\s+/);
  if (aIdx < 0) { errors.push(`Q${num}: options block not found`); continue; }
  const stem = before.slice(0, aIdx).replace(/\s+/g, ' ').trim();
  const optBlock = before.slice(aIdx);
  const parts = [...optBlock.matchAll(/(?:^|\s)([A-D])\.\s*/g)];
  const options = parts.map((p, i) => {
    const start = p.index + p[0].length;
    const end = i + 1 < parts.length ? parts[i + 1].index : optBlock.length;
    return optBlock.slice(start, end).replace(/\s+/g, ' ').trim();
  });
  const letters = parts.map((p) => p[1]).join('');
  if (letters !== 'ABCD') { errors.push(`Q${num}: option markers = ${letters}`); continue; }
  if (options.some((o) => !o) || new Set(options).size !== 4) { errors.push(`Q${num}: options invalid ${JSON.stringify(options)}`); continue; }
  if (!stem) { errors.push(`Q${num}: empty stem`); continue; }

  items.push({
    question: stem,
    options,
    answerIndex: 'ABCD'.indexOf(letter),
    explanationBn: explanationRaw.replace(/\s+/g, ' ').trim(),
    topicKey,
    difficulty: 'medium',
    _num: num, _type: type, _answerLetter: letter,
  });
}

items.sort((a, b) => a._num - b._num);
if (errors.length) { console.error('PARSE ERRORS:\n' + errors.join('\n')); process.exit(1); }

const out = items.map(({ _num, _type, _answerLetter, ...rest }) => rest);
fs.mkdirSync(path.dirname(path.resolve(output)), { recursive: true });
fs.writeFileSync(path.resolve(output), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log(`Parsed ${items.length} questions -> ${output}`);
for (const it of items) console.log(`  Q${String(it._num).padStart(2)} [${it._type}] answer=${it._answerLetter} topic=${it.topicKey} stem="${it.question.slice(0, 60)}…"`);
