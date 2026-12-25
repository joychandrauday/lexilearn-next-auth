'use client';

import React from 'react';
import Link from 'next/link';

interface MarkdownViewerProps {
  content: string;
}

export default function MarkdownViewer({ content }: MarkdownViewerProps) {
  if (!content) return null;

  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];

  let currentList: { text: string; indent: number; ordered: boolean; num?: string }[] = [];
  let currentTable: string[][] = [];
  let inCodeBlock = false;
  let codeLines: string[] = [];

  const flushList = (keyPrefix: string) => {
    if (currentList.length === 0) return;
    const isOrdered = currentList[0]?.ordered;
    const listItems = currentList.map((item, idx) => {
      const isSub = item.indent > 0;
      return (
        <li
          key={`${keyPrefix}-li-${idx}`}
          className={`flex items-start gap-2 text-xs sm:text-sm leading-relaxed ${
            isSub ? 'ml-4 text-gray-700 my-0.5' : 'text-gray-800 my-1'
          }`}
        >
          {item.ordered ? (
            <span className="mt-0.5 shrink-0 text-[11px] font-black text-emerald-700 min-w-[16px]">
              {item.num || `${idx + 1}.`}
            </span>
          ) : (
            <span
              className={`mt-1.5 shrink-0 rounded-full ${
                isSub ? 'w-1.5 h-1.5 bg-emerald-400' : 'w-2 h-2 bg-emerald-600'
              }`}
            />
          )}
          <div className="flex-1">{renderInline(item.text)}</div>
        </li>
      );
    });

    const Tag = isOrdered ? 'ol' : 'ul';
    elements.push(
      <Tag key={`${keyPrefix}-list`} className="my-2 space-y-1 pl-1 list-none">
        {listItems}
      </Tag>
    );
    currentList = [];
  };

  const flushTable = (keyPrefix: string) => {
    if (currentTable.length === 0) return;
    const rows = currentTable.filter(
      (cells) => !cells.every((c) => /^[:\-\s]+$/.test(c))
    );
    if (rows.length > 0) {
      const header = rows[0];
      const body = rows.slice(1);
      elements.push(
        <div
          key={`${keyPrefix}-table`}
          className="my-2.5 overflow-x-auto rounded-xl border border-slate-200"
        >
          <table className="w-full text-left border-collapse text-xs">
            <thead className="bg-slate-100 text-slate-800">
              <tr>
                {header.map((cell, ci) => (
                  <th
                    key={ci}
                    className="px-2.5 py-1.5 font-black border-b border-slate-200 whitespace-nowrap"
                  >
                    {renderInline(cell)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {body.map((row, ri) => (
                <tr key={ri} className="hover:bg-slate-50/70">
                  {row.map((cell, ci) => (
                    <td key={ci} className="px-2.5 py-1.5 text-slate-700 align-top">
                      {renderInline(cell)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    }
    currentTable = [];
  };

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();

    // Fenced code blocks
    if (trimmed.startsWith('```')) {
      flushList(`code-fl-${index}`);
      flushTable(`code-ft-${index}`);
      if (inCodeBlock) {
        elements.push(
          <pre
            key={`code-${index}`}
            className="my-2 p-2.5 rounded-xl bg-slate-900 text-emerald-200 text-[11px] font-mono overflow-x-auto"
          >
            <code>{codeLines.join('\n')}</code>
          </pre>
        );
        codeLines = [];
        inCodeBlock = false;
      } else {
        inCodeBlock = true;
      }
      return;
    }

    if (inCodeBlock) {
      codeLines.push(rawLine);
      return;
    }

    // Markdown table row: | a | b |
    if (trimmed.startsWith('|') && trimmed.endsWith('|') && trimmed.length > 2) {
      flushList(`tbl-fl-${index}`);
      const cells = trimmed
        .slice(1, -1)
        .split('|')
        .map((c) => c.trim());
      currentTable.push(cells);
      return;
    } else if (currentTable.length > 0) {
      flushTable(`flush-tbl-${index}`);
    }

    // Check list item (*, -, •, or 1.)
    const orderedMatch = rawLine.match(/^(\s*)(\d+\.)\s+(.+)$/);
    const bulletMatch = rawLine.match(/^(\s*)[\*\-\•]\s+(.+)$/);
    if (orderedMatch) {
      currentList.push({
        indent: orderedMatch[1].length,
        num: orderedMatch[2],
        text: orderedMatch[3],
        ordered: true,
      });
      return;
    }
    if (bulletMatch) {
      currentList.push({
        indent: bulletMatch[1].length,
        text: bulletMatch[2],
        ordered: false,
      });
      return;
    }

    if (currentList.length > 0) {
      flushList(`flush-${index}`);
    }

    if (!trimmed) {
      elements.push(<div key={`spacer-${index}`} className="h-1.5" />);
      return;
    }

    if (trimmed.startsWith('>')) {
      const quoteText = trimmed.replace(/^>\s*/, '');
      elements.push(
        <blockquote
          key={`bq-${index}`}
          className="border-l-3 border-emerald-500 bg-emerald-50/50 px-3 py-1.5 rounded-r-lg my-2 text-xs text-slate-700 italic"
        >
          {renderInline(quoteText)}
        </blockquote>
      );
      return;
    }

    if (trimmed.startsWith('####')) {
      const title = trimmed.replace(/^####\s*/, '');
      elements.push(
        <h5
          key={`h4-${index}`}
          className="text-xs font-bold text-slate-800 uppercase tracking-wide mt-2.5 mb-1 flex items-center gap-1.5"
        >
          <span className="w-1.5 h-3 bg-emerald-500 rounded-xs" />
          {renderInline(title)}
        </h5>
      );
      return;
    }

    if (trimmed.startsWith('###')) {
      const title = trimmed.replace(/^###\s*/, '');
      elements.push(
        <div
          key={`h3-${index}`}
          className="bg-slate-100/80 border-l-3 border-emerald-600 px-2.5 py-1.5 rounded-r-lg my-2 text-xs sm:text-sm font-black text-slate-900"
        >
          {renderInline(title)}
        </div>
      );
      return;
    }

    if (trimmed.startsWith('##')) {
      const title = trimmed.replace(/^##\s*/, '');
      elements.push(
        <h4
          key={`h2-${index}`}
          className="text-sm font-black text-slate-900 mt-3 mb-1.5 border-b border-gray-200 pb-1"
        >
          {renderInline(title)}
        </h4>
      );
      return;
    }

    if (trimmed.startsWith('[') && trimmed.includes(']')) {
      elements.push(
        <div
          key={`callout-${index}`}
          className="bg-amber-50/80 border border-amber-200/80 text-amber-900 p-2.5 rounded-xl my-2 text-xs leading-relaxed font-medium"
        >
          {renderInline(trimmed)}
        </div>
      );
      return;
    }

    elements.push(
      <p
        key={`p-${index}`}
        className="text-xs sm:text-sm text-gray-800 leading-relaxed my-1 font-normal"
      >
        {renderInline(trimmed)}
      </p>
    );
  });

  if (inCodeBlock && codeLines.length > 0) {
    elements.push(
      <pre
        key="code-final"
        className="my-2 p-2.5 rounded-xl bg-slate-900 text-emerald-200 text-[11px] font-mono overflow-x-auto"
      >
        <code>{codeLines.join('\n')}</code>
      </pre>
    );
  }
  flushList('final-list');
  flushTable('final-table');

  return <div className="markdown-chat-body space-y-0.5 min-w-0 max-w-full break-words">{elements}</div>;
}

// Inline formatting: **bold**, `code`, and [label](url) links
function renderInline(text: string): React.ReactNode {
  if (!text) return null;

  const parts: React.ReactNode[] = [];
  const boldRegex = /\*\*(.*?)\*\*/g;
  let lastIndex = 0;
  let match;

  while ((match = boldRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      parts.push(...processLinksAndCode(text.substring(lastIndex, match.index), `seg-${lastIndex}`));
    }
    parts.push(
      <strong
        key={`bold-${match.index}`}
        className="font-bold text-slate-900 bg-emerald-50/70 px-1 py-0.5 rounded"
      >
        {match[1]}
      </strong>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < text.length) {
    parts.push(...processLinksAndCode(text.substring(lastIndex), `seg-${lastIndex}`));
  }

  return <>{parts}</>;
}

function processLinksAndCode(segment: string, keyPrefix: string): React.ReactNode[] {
  const linkRegex = /\[([^\]]+)\]\(((?:https?:\/\/|\/)[^\s)]+)\)/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  while ((match = linkRegex.exec(segment)) !== null) {
    if (match.index > lastIndex) {
      parts.push(processCode(segment.substring(lastIndex, match.index), `${keyPrefix}-${lastIndex}`));
    }
    const label = match[1];
    const href = match[2];
    if (href.startsWith('/')) {
      parts.push(
        <Link
          key={`${keyPrefix}-lnk-${match.index}`}
          href={href}
          className="text-emerald-700 font-bold underline decoration-emerald-300 underline-offset-2 hover:text-emerald-900"
        >
          {label}
        </Link>
      );
    } else {
      parts.push(
        <a
          key={`${keyPrefix}-ext-${match.index}`}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-emerald-700 font-bold underline decoration-emerald-300 underline-offset-2 hover:text-emerald-900"
        >
          {label}
        </a>
      );
    }
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < segment.length) {
    parts.push(processCode(segment.substring(lastIndex), `${keyPrefix}-tail`));
  }

  return parts;
}

function processCode(segment: string, keyPrefix: string): React.ReactNode {
  const codeRegex = /`([^`]+)`/g;
  const parts: React.ReactNode[] = [];
  let lastIndex = 0;
  let match;

  while ((match = codeRegex.exec(segment)) !== null) {
    if (match.index > lastIndex) {
      parts.push(segment.substring(lastIndex, match.index));
    }
    parts.push(
      <code
        key={`${keyPrefix}-code-${match.index}`}
        className="font-mono text-[11px] sm:text-xs bg-slate-100 text-emerald-800 px-1.5 py-0.5 rounded border border-slate-200/60 font-semibold"
      >
        {match[1]}
      </code>
    );
    lastIndex = match.index + match[0].length;
  }

  if (lastIndex < segment.length) {
    parts.push(segment.substring(lastIndex));
  }

  return parts;
}
