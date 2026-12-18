import assert from 'node:assert/strict';
import { AUDITED_EXAM_TRICKS } from '../lib/exam-tricks/seed-data';
import {
  pickDiverseSliderConcepts,
  validateHookNotSpoiledByExample,
  validateTrickFormulaAndPlain,
} from '../lib/exam-tricks/helpers';

// 1. All 15 seed concepts must use concept-* slugs and pass formula + non-spoiled hook validation
assert.equal(AUDITED_EXAM_TRICKS.length, 15, 'Expected 15 audited concepts');
for (const c of AUDITED_EXAM_TRICKS) {
  assert.ok(c.id.startsWith('concept-'), `Concept slug must start with concept-: ${c.id}`);
  assert.ok(!c.id.includes('trick'), `Concept slug must not contain trick: ${c.id}`);

  const formulaRes = validateTrickFormulaAndPlain(c.latex, c.plain);
  assert.ok(!('error' in formulaRes), `Formula validation failed for ${c.id}`);

  const hookRes = validateHookNotSpoiledByExample(c.example, c.hookQuestion);
  assert.equal(hookRes.ok, true, `Hook spoiled by example for ${c.id}`);
  assert.ok(c.hookQuestion && c.hookQuestion.trim().length > 0, `Missing hookQuestion for ${c.id}`);
  assert.ok(Array.isArray(c.options) && c.options.length >= 2, `Missing options for ${c.id}`);
}

// 2. Validation must reject identical question or identical numbers
const identicalCheck = validateHookNotSpoiledByExample(
  { question: 'বার্ষিক ১০% হারে ৫,০০০ টাকার ২ বছরের পার্থক্য কত?', solution: '৫০ টাকা' },
  'বার্ষিক ১০% হারে ৫,০০০ টাকার ২ বছরের পার্থক্য কত?'
);
assert.equal(identicalCheck.ok, false, 'Should reject identical hookQuestion');

const sameNumbersCheck = validateHookNotSpoiledByExample(
  { question: 'বার্ষিক ১০% হারে ৫,০০০ টাকার ২ বছরের পার্থক্য কত?', solution: '৫০ টাকা' },
  '৫,০০০ টাকার বার্ষিক ১০% হারে ২ বছরের CI ও SI পার্থক্য কত?'
);
assert.equal(sameNumbersCheck.ok, false, 'Should reject hookQuestion with identical numbers');

// 3. Slider must pick 5 distinct subjects (math, banking, english, bangla, gk)
for (const featured of AUDITED_EXAM_TRICKS) {
  const slider = pickDiverseSliderConcepts(AUDITED_EXAM_TRICKS, featured.id, 5);
  assert.equal(slider.length, 5, `Expected 5 slider concepts for ${featured.id}`);
  const subjects = new Set(slider.map((s) => s.subject));
  assert.equal(subjects.size, 5, `Expected 5 unique subjects for ${featured.id}, got ${[...subjects].join(',')}`);
}

console.log('PASS: Concept Lab validation (15 concepts, non-spoiled hooks, 5-subject slider mix, concept-* slugs)');
