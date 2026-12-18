'use client';

import React from 'react';
import { formatLatexToPlainMath } from '../../lib/math/format-math';

interface MathKatexRendererProps {
  content: string;
  className?: string;
  variant?: 'dark' | 'light' | 'quiet';
}

function renderWithSubSup(text: string): React.ReactNode {
  const tokens = text.split(/(_[0-9a-zA-Z]+|\^\([^)]+\))/g);
  if (tokens.length === 1) return text;
  return tokens.map((tok, i) => {
    if (tok.startsWith('_') && tok.length > 1) {
      return (
        <sub key={i} className="text-[0.75em] align-sub leading-none">
          {tok.slice(1)}
        </sub>
      );
    }
    if (tok.startsWith('^(') && tok.endsWith(')')) {
      return (
        <sup key={i} className="text-[0.75em] align-super leading-none">
          {tok.slice(2, -1)}
        </sup>
      );
    }
    return <React.Fragment key={i}>{tok}</React.Fragment>;
  });
}

/**
 * MathKatexRenderer parses standard math notations:
 * - $...$ for inline math
 * - $$...$$ for block math
 * Renders LaTeX/formula symbols cleanly with mathematical typography.
 */
export default function MathKatexRenderer({
  content,
  className = '',
  variant = 'dark',
}: MathKatexRendererProps) {
  if (!content) return null;

  // Split by $$...$$ or $...$
  const parts = content.split(/(\$\$[\s\S]*?\$\$|\$[^\$]+?\$)/g);

  const blockCls =
    variant === 'quiet'
      ? 'block text-lg sm:text-xl text-stone-900 font-bold tracking-tight leading-relaxed break-words'
      : variant === 'light'
      ? 'block my-1.5 px-3 py-2 bg-white border border-amber-300/80 rounded-lg text-center font-mono text-sm sm:text-base text-stone-900 font-bold overflow-x-auto'
      : 'block my-2 p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-center font-mono text-sm sm:text-base text-amber-300 font-semibold overflow-x-auto';

  const inlineCls =
    variant === 'quiet'
      ? 'inline font-semibold text-stone-900'
      : variant === 'light'
      ? 'inline-block px-1.5 py-0.5 mx-0.5 bg-stone-100 border border-stone-300 rounded text-stone-900 font-mono text-xs sm:text-sm font-semibold'
      : 'inline-block px-1.5 py-0.5 mx-0.5 bg-amber-500/15 border border-amber-500/30 rounded text-amber-300 font-mono text-xs sm:text-sm font-semibold';

  return (
    <span className={`inline-block leading-relaxed ${className}`}>
      {parts.map((part, index) => {
        if (part.startsWith('$$') && part.endsWith('$$')) {
          const formula = part.slice(2, -2).trim();
          return (
            <span key={index} className={blockCls}>
              {renderWithSubSup(cleanMathSyntax(formula))}
            </span>
          );
        }

        if (part.startsWith('$') && part.endsWith('$')) {
          const formula = part.slice(1, -1).trim();
          return (
            <span key={index} className={inlineCls}>
              {renderWithSubSup(cleanMathSyntax(formula))}
            </span>
          );
        }

        // Render plain text with line breaks preserved
        return (
          <span key={index} className="whitespace-pre-wrap">
            {part}
          </span>
        );
      })}
    </span>
  );
}

/**
 * Transforms common LaTeX math syntax into readable unicode/formatted strings
 * for ultra-fast rendering without heavy external runtime dependencies.
 */
function cleanMathSyntax(formula: string): string {
  return formatLatexToPlainMath(formula);
}
