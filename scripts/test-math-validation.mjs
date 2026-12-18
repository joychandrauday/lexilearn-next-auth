import assert from 'node:assert/strict';
import { PROBLEMS, FORMULA_VAULTS } from '../lib/math/math-data.ts';
import {
  formatLatexToPlainMath,
  hasBalancedDelimiters,
  hasStrayLatexCommands,
  splitMathSegments,
} from '../lib/math/format-math.ts';

function renderFullText(raw) {
  if (!raw) return '';
  return splitMathSegments(raw)
    .map((seg) => (seg.type === 'text' ? seg.value : formatLatexToPlainMath(seg.value)))
    .join('');
}

// 1. Test currency guard on unescaped $60 / $65
const currencyMix =
  'In what ratio must a grocer mix tea costing $60 per kg with tea costing $65 per kg?';
const currencySegs = splitMathSegments(currencyMix);
assert.equal(currencySegs.length, 1, 'Currency $60/$65 must not split into math span');
assert.equal(currencySegs[0].type, 'text');

// 2. Test escaped \$ literal rendering
const escaped = 'Price is \\$50 and $x + 1 = 2$.';
const escapedSegs = splitMathSegments(escaped);
assert.equal(escapedSegs[0].value, 'Price is $50 and ');
assert.equal(escapedSegs[1].type, 'inline');

// 3. Validate all PROBLEMS
for (const [idx, p] of PROBLEMS.entries()) {
  const uniqueOpts = new Set(p.options);
  assert.equal(uniqueOpts.size, p.options.length, `Problem #${idx} has duplicate options`);
  assert.ok(p.options.includes(p.correctAnswer), `Problem #${idx} correctAnswer not in options`);

  for (const fieldName of ['question', 'shortcutSolution', 'detailedSolution']) {
    const val = p[fieldName] || '';
    if (!val) continue;
    const rendered = renderFullText(val);
    assert.ok(
      !hasStrayLatexCommands(rendered),
      `Problem #${idx} (${p.stream}/${p.topic}) ${fieldName} has stray LaTeX: ${rendered}`
    );
    assert.ok(
      !/\\frac|\\left|\\right|\\text/.test(rendered),
      `Problem #${idx} ${fieldName} leaked raw command: ${rendered}`
    );
    // Ensure no segment swallowed multi-word English prose
    const segs = splitMathSegments(val);
    for (const seg of segs) {
      if (seg.type !== 'text') {
        assert.ok(
          !/costing\s+\d+\s+per\s+kg/i.test(seg.value),
          `Problem #${idx} ${fieldName} swallowed currency prose: ${seg.value}`
        );
      }
    }
  }
}

// 4. Validate all FORMULA_VAULTS
for (const v of FORMULA_VAULTS) {
  for (const f of v.formulas) {
    const plain = formatLatexToPlainMath(f.latex);
    assert.ok(
      !hasStrayLatexCommands(plain),
      `Formula ${v.stream}/${v.topic}/${f.name} has stray LaTeX: ${plain}`
    );
    assert.ok(
      hasBalancedDelimiters(plain),
      `Formula ${v.stream}/${v.topic}/${f.name} has unbalanced delimiters: ${plain}`
    );
  }
}

console.log(
  `PASS: Validated ${PROBLEMS.length} math problems and ${FORMULA_VAULTS.length} formula vaults (0 raw LaTeX, 0 currency swallows, 0 duplicate options).`
);
