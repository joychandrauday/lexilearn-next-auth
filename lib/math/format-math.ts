/**
 * Transforms LaTeX math syntax into clean, readable Unicode plain math
 * with proper balanced-brace parsing and grouping preservation.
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
  'h': 'ₕ',
  'i': 'ᵢ',
  'j': 'ⱼ',
  'k': 'ₖ',
  'l': 'ₗ',
  'm': 'ₘ',
  'n': 'ₙ',
  'o': 'ₒ',
  'p': 'ₚ',
  'r': 'ᵣ',
  's': 'ₛ',
  't': 'ₜ',
  'u': 'ᵤ',
  'v': 'ᵥ',
  'x': 'ₓ',
};

function toSuperscript(str: string): string {
  const chars = [...str];
  if (chars.length > 0 && chars.every((c) => SUPERSCRIPT_MAP[c])) {
    return chars.map((c) => SUPERSCRIPT_MAP[c]).join('');
  }
  return `^(${str})`;
}

function toSubscript(str: string): string {
  const chars = [...str];
  if (chars.length > 0 && chars.every((c) => SUBSCRIPT_MAP[c])) {
    return chars.map((c) => SUBSCRIPT_MAP[c]).join('');
  }
  return `_${str}`;
}

/**
 * Extracts a balanced `{...}` group starting at `openBraceIdx`.
 * Returns `{ content, nextIdx }` or null if unbalanced.
 */
function extractBracedGroup(
  input: string,
  openBraceIdx: number
): { content: string; nextIdx: number } | null {
  if (input[openBraceIdx] !== '{') return null;
  let depth = 0;
  for (let i = openBraceIdx; i < input.length; i++) {
    const ch = input[i];
    if (ch === '\\') {
      i++; // skip escaped char
      continue;
    }
    if (ch === '{') depth++;
    else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return {
          content: input.slice(openBraceIdx + 1, i),
          nextIdx: i + 1,
        };
      }
    }
  }
  return null;
}

function needsGroupingParens(expr: string): boolean {
  const trimmed = expr.trim();
  if (!trimmed) return false;
  // Already wrapped in outer parens that match each other
  if (trimmed.startsWith('(') && trimmed.endsWith(')')) {
    let depth = 0;
    let wrapsAll = true;
    for (let i = 0; i < trimmed.length - 1; i++) {
      if (trimmed[i] === '(') depth++;
      else if (trimmed[i] === ')') depth--;
      if (depth === 0) {
        wrapsAll = false;
        break;
      }
    }
    if (wrapsAll) return false;
  }
  // Contains binary operators or whitespace indicating multiple tokens
  return /[+\-×÷*/=]|\s/.test(trimmed);
}

function wrapIfNeeded(expr: string): string {
  const t = expr.trim();
  return needsGroupingParens(t) ? `(${t})` : t;
}

function replaceCommandWithArg(
  input: string,
  command: string,
  formatter: (arg: string) => string
): string {
  let out = input;
  let safety = 0;
  while (safety++ < 50) {
    const idx = out.indexOf(command);
    if (idx === -1) break;
    let braceIdx = idx + command.length;
    while (braceIdx < out.length && out[braceIdx] === ' ') braceIdx++;
    const grp = extractBracedGroup(out, braceIdx);
    if (!grp) break;
    out = out.slice(0, idx) + formatter(grp.content) + out.slice(grp.nextIdx);
  }
  return out;
}

function replaceFrac(input: string): string {
  let out = input;
  let safety = 0;
  while (safety++ < 50) {
    const idx = out.indexOf('\\frac');
    if (idx === -1) break;
    let numStart = idx + 5;
    while (numStart < out.length && out[numStart] === ' ') numStart++;
    const numGrp = extractBracedGroup(out, numStart);
    if (!numGrp) break;

    let denStart = numGrp.nextIdx;
    while (denStart < out.length && out[denStart] === ' ') denStart++;
    const denGrp = extractBracedGroup(out, denStart);
    if (!denGrp) break;

    const numClean = formatLatexToPlainMath(numGrp.content);
    const denClean = formatLatexToPlainMath(denGrp.content);
    const formatted = `${wrapIfNeeded(numClean)} / ${wrapIfNeeded(denClean)}`;
    out = out.slice(0, idx) + formatted + out.slice(denGrp.nextIdx);
  }
  return out;
}

export function formatLatexToPlainMath(formula: string): string {
  if (!formula) return '';

  let out = formula.trim();
  // Strip wrapping $ or $$ delimiters if present
  if (out.startsWith('$$') && out.endsWith('$$') && out.length >= 4) {
    out = out.slice(2, -2).trim();
  } else if (out.startsWith('$') && out.endsWith('$') && out.length >= 2) {
    out = out.slice(1, -1).trim();
  }

  // 1. Delimiter sizing commands MUST be stripped BEFORE \le / \ge / \right etc.
  out = out
    .replace(/\\left\s*\(/g, '(')
    .replace(/\\right\s*\)/g, ')')
    .replace(/\\left\s*\[/g, '[')
    .replace(/\\right\s*\]/g, ']')
    .replace(/\\left\s*\\\{/g, '{')
    .replace(/\\right\s*\\\}/g, '}')
    .replace(/\\left\s*\|/g, '|')
    .replace(/\\right\s*\|/g, '|')
    .replace(/\\left\s*\./g, '')
    .replace(/\\right\s*\./g, '')
    .replace(/\\\{/g, '{')
    .replace(/\\\}/g, '}');

  // 2. Spacing & escaped punctuation
  out = out
    .replace(/\\qquad/g, '   ')
    .replace(/\\quad/g, '  ')
    .replace(/\\[,;:!\s]/g, ' ')
    .replace(/\\%/g, '%');

  // 3. Text wrappers (balanced)
  out = replaceCommandWithArg(out, '\\text', (s) => s);
  out = replaceCommandWithArg(out, '\\mathrm', (s) => s);
  out = replaceCommandWithArg(out, '\\mathbf', (s) => s);

  // 4. Function names
  out = out
    .replace(/\\(log|ln|sin|cos|tan|sec|csc|cot|lim|max|min)(?![a-zA-Z])/g, '$1');

  // 5. Common operators & symbols (use negative lookahead so \le never matches \left)
  out = out
    .replace(/\\times(?![a-zA-Z])/g, ' × ')
    .replace(/\\cdot(?![a-zA-Z])/g, ' · ')
    .replace(/\\div(?![a-zA-Z])/g, ' ÷ ')
    .replace(/\\pm(?![a-zA-Z])/g, ' ± ')
    .replace(/\\neq?(?![a-zA-Z])/g, ' ≠ ')
    .replace(/\\leq?(?![a-zA-Z])/g, ' ≤ ')
    .replace(/\\geq?(?![a-zA-Z])/g, ' ≥ ')
    .replace(/\\approx(?![a-zA-Z])/g, ' ≈ ')
    .replace(/\\implies(?![a-zA-Z])/g, ' ⟹ ')
    .replace(/\\iff(?![a-zA-Z])/g, ' ⟺ ')
    .replace(/\\(rightarrow|to)(?![a-zA-Z])/g, ' → ')
    .replace(/\\cap(?![a-zA-Z])/g, ' ∩ ')
    .replace(/\\cup(?![a-zA-Z])/g, ' ∪ ')
    .replace(/\\in(?![a-zA-Z])/g, ' ∈ ')
    .replace(/\\notin(?![a-zA-Z])/g, ' ∉ ')
    .replace(/\\circ(?![a-zA-Z])/g, '°')
    .replace(/\\pi(?![a-zA-Z])/g, 'π')
    .replace(/\\theta(?![a-zA-Z])/g, 'θ')
    .replace(/\\alpha(?![a-zA-Z])/g, 'α')
    .replace(/\\beta(?![a-zA-Z])/g, 'β')
    .replace(/\\(dots|ldots)(?![a-zA-Z])/g, '...');

  // 6. Square roots (balanced braces first, then single-token)
  out = replaceCommandWithArg(out, '\\sqrt', (arg) => `√(${formatLatexToPlainMath(arg)})`);
  out = out.replace(/\\sqrt\s*([0-9a-zA-Z]+)/g, '√$1');

  // 7. Fractions (balanced recursive)
  out = replaceFrac(out);

  // 8. Permutation / Combination shorthand like ^{n}P_r or ^{10}C_2
  out = out.replace(/\^\{([^{}]+)\}([PC])_\{?([^{}\s,.)]+)\}?/g, (_, n, op, r) => {
    return `${toSuperscript(n)}${op}${toSubscript(r)}`;
  });

  // 9. Superscripts & subscripts
  out = out
    .replace(/\^\{([^{}]+)\}/g, (_, s) => toSuperscript(s))
    .replace(/\^([0-9n])/g, (_, s) => toSuperscript(s))
    .replace(/_\{([^{}]+)\}/g, (_, s) => toSubscript(s))
    .replace(/_([0-9a-zA-Z])/g, (_, s) => toSubscript(s));

  return out.replace(/\s{2,}/g, ' ').trim();
}

export function hasBalancedDelimiters(text: string): boolean {
  const stack: string[] = [];
  const pairs: Record<string, string> = { ')': '(', ']': '[', '}': '{' };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '\\') {
      i++;
      continue;
    }
    if (ch === '(' || ch === '[' || ch === '{') stack.push(ch);
    else if (ch === ')' || ch === ']' || ch === '}') {
      if (stack.pop() !== pairs[ch]) return false;
    }
  }
  return stack.length === 0;
}

export function hasStrayLatexCommands(plainText: string): boolean {
  // Detects leftover LaTeX commands (\frac, \left, \log, etc.) or broken "≤ ft(" leakage
  if (/\\[a-zA-Z]+/.test(plainText)) return true;
  if (/≤\s*ft\s*\(/.test(plainText)) return true;
  return false;
}

export interface MathSegment {
  type: 'block' | 'inline' | 'text';
  value: string;
}

const ESCAPED_DOLLAR_TOKEN = '__OWL_LITERAL_DOLLAR__';

export function splitMathSegments(raw: string): MathSegment[] {
  const safe = raw.replace(/\\\$/g, ESCAPED_DOLLAR_TOKEN);
  const segments: MathSegment[] = [];
  let i = 0;
  let textStart = 0;

  while (i < safe.length) {
    if (safe[i] === '$' && safe[i + 1] === '$') {
      const closeIdx = safe.indexOf('$$', i + 2);
      if (closeIdx !== -1) {
        if (i > textStart) {
          segments.push({ type: 'text', value: safe.slice(textStart, i).replaceAll(ESCAPED_DOLLAR_TOKEN, '$') });
        }
        segments.push({
          type: 'block',
          value: safe.slice(i + 2, closeIdx).replaceAll(ESCAPED_DOLLAR_TOKEN, '$').trim(),
        });
        i = closeIdx + 2;
        textStart = i;
        continue;
      }
    }

    if (safe[i] === '$') {
      const afterDollar = safe.slice(i + 1);
      const looksLikeCurrency = /^[\d০-৯]+(?:,[\d০-৯]{3})*(?:\.[\d০-৯]+)?(?=\s+[a-zA-Z\u0980-\u09FF]{2,}|[.,;:](?![\d০-৯])|\s*$)/.test(afterDollar);
      if (!looksLikeCurrency) {
        const closeIdx = safe.indexOf('$', i + 1);
        if (closeIdx !== -1 && !safe.slice(i + 1, closeIdx).includes('\n\n')) {
          const inner = safe.slice(i + 1, closeIdx);
          const proseSwallow = /^[\d০-৯][\d০-৯,.]*\s+[a-zA-Z]{2,}/.test(inner) && !/[=\\^_+*/]/.test(inner);
          if (!proseSwallow && inner.trim().length > 0) {
            if (i > textStart) {
              segments.push({ type: 'text', value: safe.slice(textStart, i).replaceAll(ESCAPED_DOLLAR_TOKEN, '$') });
            }
            segments.push({
              type: 'inline',
              value: inner.replaceAll(ESCAPED_DOLLAR_TOKEN, '$').trim(),
            });
            i = closeIdx + 1;
            textStart = i;
            continue;
          }
        }
      }
    }

    i++;
  }

  if (textStart < safe.length) {
    segments.push({ type: 'text', value: safe.slice(textStart).replaceAll(ESCAPED_DOLLAR_TOKEN, '$') });
  }

  return segments;
}

export function normalizeFormulaForDedup(formula: string): string {
  const plain = formatLatexToPlainMath(formula);
  return plain
    .toLowerCase()
    .replace(/\s+/g, '')
    .replace(/[()[\]{}]/g, '')
    .replace(/diff=/g, '')
    .replace(/d₂=/g, '')
    .replace(/d2=/g, '');
}
