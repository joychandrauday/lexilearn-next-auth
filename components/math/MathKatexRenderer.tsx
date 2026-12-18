'use client';

import React from 'react';
import { formatLatexToPlainMath } from '../../lib/math/format-math';

interface MathKatexRendererProps {
  content: string;
  className?: string;
  variant?: 'dark' | 'light';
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
    variant === 'light'
      ? 'block my-1.5 px-3 py-2 bg-white border border-amber-300/80 rounded-lg text-center font-mono text-sm sm:text-base text-stone-900 font-bold overflow-x-auto'
      : 'block my-2 p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-center font-mono text-sm sm:text-base text-amber-300 font-semibold overflow-x-auto';

  const inlineCls =
    variant === 'light'
      ? 'inline-block px-1.5 py-0.5 mx-0.5 bg-stone-100 border border-stone-300 rounded text-stone-900 font-mono text-xs sm:text-sm font-semibold'
      : 'inline-block px-1.5 py-0.5 mx-0.5 bg-amber-500/15 border border-amber-500/30 rounded text-amber-300 font-mono text-xs sm:text-sm font-semibold';

  return (
    <span className={`inline-block leading-relaxed ${className}`}>
      {parts.map((part, index) => {
        if (part.startsWith('$$') && part.endsWith('$$')) {
          const formula = part.slice(2, -2).trim();
          return (
            <span key={index} className={blockCls}>
              {cleanMathSyntax(formula)}
            </span>
          );
        }

        if (part.startsWith('$') && part.endsWith('$')) {
          const formula = part.slice(1, -1).trim();
          return (
            <span key={index} className={inlineCls}>
              {cleanMathSyntax(formula)}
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
