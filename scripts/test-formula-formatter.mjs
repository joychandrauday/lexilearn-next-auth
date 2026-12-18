import assert from 'node:assert/strict';
import {
  formatLatexToPlainMath,
  hasBalancedDelimiters,
  hasStrayLatexCommands,
  normalizeFormulaForDedup,
} from '../lib/math/format-math.ts';

const cases = [
  {
    name: 'CI/SI 2-year difference with \\left( and \\right)',
    latex: 'D_2 = P \\times \\left(\\frac{r}{100}\\right)^2',
    expected: 'D₂ = P × (r / 100)²',
  },
  {
    name: 'Two workers joint rate preserves denominator grouping',
    latex: '\\text{Time} = \\frac{x \\times y}{x + y}',
    expected: 'Time = (x × y) / (x + y)',
  },
  {
    name: 'Price rise consumption drop preserves (100 + R)',
    latex: '\\frac{R}{100 + R} \\times 100\\%',
    expected: 'R / (100 + R) × 100%',
  },
  {
    name: 'Algebra x^2 + 1/x^2 with \\left(',
    latex: 'x^2 + \\frac{1}{x^2} = \\left(x + \\frac{1}{x}\\right)^2 - 2 = k^2 - 2',
    expected: 'x² + 1 / x² = (x + 1 / x)² - 2 = k² - 2',
  },
  {
    name: 'Logarithm base change',
    latex: '\\log_a b = \\frac{\\log_k b}{\\log_k a} = \\frac{1}{\\log_b a}',
    expected: 'logₐ b = (logₖ b) / (logₖ a) = 1 / (log_b a)',
  },
  {
    name: 'Permutations and combinations',
    latex: '^{n}P_r = \\frac{n!}{(n - r)!}, \\quad ^{n}C_r = \\frac{n!}{r!(n - r)!}',
    expected: 'ⁿPᵣ = n! / ((n - r)!), ⁿCᵣ = n! / (r!(n - r)!)',
  },
  {
    name: 'Nested fraction + sqrt',
    latex: '\\sqrt{a^2 + \\frac{b}{c + d}}',
    expected: '√(a² + b / (c + d))',
  },
  {
    name: 'Inequality \\leq and \\geq still work without breaking \\left',
    latex: 'a \\leq b \\ge c',
    expected: 'a ≤ b ≥ c',
  },
];

for (const c of cases) {
  const actual = formatLatexToPlainMath(c.latex);
  assert.equal(hasBalancedDelimiters(c.latex), true, `${c.name}: balanced delimiters`);
  assert.equal(hasStrayLatexCommands(actual), false, `${c.name}: no stray latex in "${actual}"`);
  assert.equal(actual, c.expected, `${c.name}: got "${actual}"`);
}

// Negative tests
assert.equal(hasBalancedDelimiters('(a + b'), false, 'Detects unbalanced paren');
assert.equal(hasBalancedDelimiters('\\frac{a}{b'), false, 'Detects unbalanced brace');
assert.equal(hasStrayLatexCommands('D₂ = P × ≤ ft((r / 100))²'), true, 'Detects ≤ ft( leakage');
assert.equal(hasStrayLatexCommands('\\log_a b'), true, 'Detects \\log leakage');

// Dedup test
assert.equal(
  normalizeFormulaForDedup('Diff = P × (r / 100)²'),
  normalizeFormulaForDedup('D_2 = P \\times \\left(\\frac{r}{100}\\right)^2'),
  'CI/SI duplicate formulas normalize identically'
);

console.log(`PASS: all ${cases.length} formula formatting + validation + dedup assertions passed.`);
