'use client';

import React from 'react';
import { formatLatexToPlainMath, splitMathSegments } from '../../lib/math/format-math';

interface MathKatexRendererProps {
  content: string;
  className?: string;
  variant?: 'dark' | 'light' | 'quiet';
}

function renderWithSubSup(text: string): React.ReactNode {
  const tokens = text.split(
    /(\^\{[^}]+\}|_\{[^}]+\}|\^[0-9০-৯a-zA-Z°√]+|_[0-9০-৯a-zA-Z√]+)/g
  );
  if (tokens.length === 1) return text;
  return tokens.map((tok, i) => {
    if (tok.startsWith('_{') && tok.endsWith('}')) {
      return (
        <sub key={i} className="text-[0.75em] align-sub leading-none">
          {tok.slice(2, -1)}
        </sub>
      );
    }
    if (tok.startsWith('^{') && tok.endsWith('}')) {
      return (
        <sup key={i} className="text-[0.75em] align-super leading-none">
          {tok.slice(2, -1)}
        </sup>
      );
    }
    if (tok.startsWith('_') && tok.length > 1) {
      return (
        <sub key={i} className="text-[0.75em] align-sub leading-none">
          {tok.slice(1)}
        </sub>
      );
    }
    if (tok.startsWith('^') && tok.length > 1) {
      return (
        <sup key={i} className="text-[0.75em] align-super leading-none">
          {tok.slice(1)}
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
  variant = 'light',
}: MathKatexRendererProps) {
  if (!content) return null;

  const segments = splitMathSegments(content);

  const blockCls =
    variant === 'quiet'
      ? 'block text-lg sm:text-xl text-[#1A2E2A] font-bold tracking-tight leading-relaxed break-words'
      : variant === 'light'
      ? 'block my-1.5 px-3 py-2 bg-[#FFF9EE] border border-[#C5A880] rounded-lg text-center font-mono text-sm sm:text-base text-[#1A2E2A] font-bold overflow-x-auto'
      : 'block my-2 p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-lg text-center font-mono text-sm sm:text-base text-amber-300 font-semibold overflow-x-auto';

  const inlineCls =
    variant === 'quiet'
      ? 'inline font-semibold text-[#1A2E2A]'
      : variant === 'light'
      ? 'inline px-1.5 py-0.5 bg-stone-100 border border-stone-300 rounded text-[#1A2E2A] font-mono text-xs sm:text-sm font-semibold'
      : 'inline px-1.5 py-0.5 bg-amber-500/15 border border-amber-500/30 rounded text-amber-300 font-mono text-xs sm:text-sm font-semibold';

  return (
    <span className={`inline leading-relaxed ${className}`}>
      {segments.map((seg, index) => {
        if (seg.type === 'block') {
          return (
            <span key={index} className={blockCls}>
              {renderWithSubSup(cleanMathSyntax(seg.value))}
            </span>
          );
        }

        if (seg.type === 'inline') {
          return (
            <span key={index} className={inlineCls}>
              {renderWithSubSup(cleanMathSyntax(seg.value))}
            </span>
          );
        }

        return (
          <span key={index} className="whitespace-pre-wrap">
            {seg.value}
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
