/**
 * Transforms common LaTeX math syntax into clean, readable Unicode plain math
 * for fast rendering without heavy external runtime dependencies.
 */
const SUPERSCRIPT_MAP: Record<string, string> = {
  '0': '⁰',
  '1': '¹',
  '2': '²',
  '3': '³',
  '4': '⁴',
  '5': '⁵',
  '6': '⁶',
  '7': '⁷',
  '8': '⁸',
  '9': '⁹',
  '+': '⁺',
  '-': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  'n': 'ⁿ',
  'i': 'ⁱ',
};

const SUBSCRIPT_MAP: Record<string, string> = {
  '0': '₀',
  '1': '₁',
  '2': '₂',
  '3': '₃',
  '4': '₄',
  '5': '₅',
  '6': '₆',
  '7': '₇',
  '8': '₈',
  '9': '₉',
  '+': '₊',
  '-': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
  'a': 'ₐ',
  'e': 'ₑ',
  'i': 'ᵢ',
  'n': 'ₙ',
  'r': 'ᵣ',
  'x': 'ₓ',
};

function toSuperscript(str: string): string {
  const chars = [...str];
  if (chars.every((c) => SUPERSCRIPT_MAP[c])) {
    return chars.map((c) => SUPERSCRIPT_MAP[c]).join('');
  }
  return `^(${str})`;
}

function toSubscript(str: string): string {
  const chars = [...str];
  if (chars.every((c) => SUBSCRIPT_MAP[c])) {
    return chars.map((c) => SUBSCRIPT_MAP[c]).join('');
  }
  return `_${str}`;
}

export function formatLatexToPlainMath(formula: string): string {
  if (!formula) return '';

  let out = formula
    // Strip wrapping $ or $$ delimiters if present
    .replace(/^\$\$|\$\$$/g, '')
    .replace(/^\$|\$$/g, '')
    // Spacing & escaped punctuation
    .replace(/\\qquad/g, '   ')
    .replace(/\\quad/g, '  ')
    .replace(/\\[,;:!]/g, ' ')
    .replace(/\\%/g, '%')
    // Text wrappers
    .replace(/\\text\{([^}]+)\}/g, '$1')
    .replace(/\\mathrm\{([^}]+)\}/g, '$1')
    // Common operators & symbols
    .replace(/\\times/g, ' × ')
    .replace(/\\cdot/g, ' · ')
    .replace(/\\div/g, ' ÷ ')
    .replace(/\\pm/g, ' ± ')
    .replace(/\\ne(q)?/g, ' ≠ ')
    .replace(/\\le(q)?/g, ' ≤ ')
    .replace(/\\ge(q)?/g, ' ≥ ')
    .replace(/\\approx/g, ' ≈ ')
    .replace(/\\implies/g, ' ⟹ ')
    .replace(/\\iff/g, ' ⟺ ')
    .replace(/\\rightarrow|\\to/g, ' → ')
    .replace(/\\cap/g, ' ∩ ')
    .replace(/\\cup/g, ' ∪ ')
    .replace(/\\in\b/g, ' ∈ ')
    .replace(/\\notin\b/g, ' ∉ ')
    .replace(/\\circ/g, '°')
    .replace(/\\pi\b/g, 'π')
    .replace(/\\theta\b/g, 'θ')
    .replace(/\\alpha\b/g, 'α')
    .replace(/\\beta\b/g, 'β')
    .replace(/\\dots|\\ldots/g, '...')
    // Brackets
    .replace(/\\left\(/g, '(')
    .replace(/\\right\)/g, ')')
    .replace(/\\left\[/g, '[')
    .replace(/\\right\]/g, ']')
    .replace(/\\left\\\{/g, '{')
    .replace(/\\right\\\}/g, '}')
    .replace(/\\\{/g, '{')
    .replace(/\\\}/g, '}')
    // Square roots
    .replace(/\\sqrt\{([^}]+)\}/g, '√($1)')
    .replace(/\\sqrt\s*([0-9a-zA-Z]+)/g, '√$1');

  // Permutation / Combination shorthand like ^{n}P_r or ^{10}C_2
  out = out.replace(/\^\{([^{}]+)\}([PC])_\{?([^{}\s,.)]+)\}?/g, (_, n, op, r) => {
    return `${toSuperscript(n)}${op}${toSubscript(r)}`;
  });

  // General superscripts & subscripts (run before \frac so \frac{Q_{cheaper}}{Q_{dearer}} flattens cleanly)
  out = out
    .replace(/\^\{([^{}]+)\}/g, (_, s) => toSuperscript(s))
    .replace(/\^([0-9n])/g, (_, s) => toSuperscript(s))
    .replace(/_\{([^{}]+)\}/g, (_, s) => toSubscript(s))
    .replace(/_([0-9nrx])/g, (_, s) => toSubscript(s));

  // Fractions (run twice to handle nested cases)
  for (let i = 0; i < 2; i++) {
    out = out.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1 / $2)');
  }

  return out.replace(/\s{2,}/g, '  ').trim();
}
