import React from 'react';

// Renders solution text with [[num/den]] tokens as stacked fractions,
// plain a/b as fractions too, and \n as step breaks.
function Fraction({ num, den }: { num: string; den: string }) {
  return (
    <span
      className="mx-0.5 inline-flex flex-col items-center align-middle leading-none"
      aria-label={`${num} by ${den}`}
    >
      <span className="border-b border-current px-1 pb-0.5 text-[0.82em] font-semibold">{num}</span>
      <span className="px-1 pt-0.5 text-[0.82em] font-semibold">{den}</span>
    </span>
  );
}

const TOKEN = /\[\[([^\]/]+)\/([^\]]+)\]\]|(?<![\w.])(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)(?![\w.])/g;

export function renderMathLine(line: string, keyPrefix: string): React.ReactNode[] {
  const parts: React.ReactNode[] = [];
  let last = 0;
  let m: RegExpExecArray | null;
  TOKEN.lastIndex = 0;
  let i = 0;
  while ((m = TOKEN.exec(line)) !== null) {
    if (m.index > last) parts.push(line.slice(last, m.index));
    const num = m[1] ?? m[3];
    const den = m[2] ?? m[4];
    parts.push(<Fraction key={`${keyPrefix}-${i++}`} num={num} den={den} />);
    last = m.index + m[0].length;
  }
  if (last < line.length) parts.push(line.slice(last));
  return parts;
}

export default function SolutionText({ text }: { text: string }) {
  const lines = text.split('\n').filter((l) => l.trim().length > 0);
  return (
    <div className="grid gap-1.5 text-sm leading-relaxed text-slate-700">
      {lines.map((line, i) => (
        <p key={i} className="m-0">
          {renderMathLine(line, `l${i}`)}
        </p>
      ))}
    </div>
  );
}

// Alligation cross diagram: cheaper / mean / dearer with cross differences.
export interface AlligationData {
  cheaper: string;
  dearer: string;
  mean: string;
  diffCheaperSide: string; // dearer - mean
  diffDearerSide: string; // mean - cheaper
  ratio: string;
  cheaperLabel?: string;
  dearerLabel?: string;
}

export function AlligationDiagram({ data }: { data: AlligationData }) {
  const cell = 'px-2 py-1 text-center text-sm font-bold text-slate-800';
  const sub = 'px-2 py-0.5 text-center text-xs font-semibold text-slate-500';
  return (
    <div className="my-3 overflow-x-auto rounded-xl border border-[#C5A880]/60 bg-[#FFF8EC] px-3 py-3">
      <table className="mx-auto border-collapse">
        <tbody>
          <tr>
            <td className={sub}>{data.cheaperLabel ?? 'কম দাম'}</td>
            <td className={sub}>গড় (mean)</td>
            <td className={sub}>{data.dearerLabel ?? 'বেশি দাম'}</td>
          </tr>
          <tr>
            <td className={cell}>{renderMathLine(data.cheaper, 'c')}</td>
            <td className={`${cell} text-[#0F766E]`}>{renderMathLine(data.mean, 'm')}</td>
            <td className={cell}>{renderMathLine(data.dearer, 'd')}</td>
          </tr>
          <tr aria-hidden>
            <td className="px-2 text-center text-[#C5A880]">↘</td>
            <td />
            <td className="px-2 text-center text-[#C5A880]">↙</td>
          </tr>
          <tr>
            <td className={cell}>{renderMathLine(data.diffCheaperSide, 'dc')}</td>
            <td className={sub}>:</td>
            <td className={cell}>{renderMathLine(data.diffDearerSide, 'dd')}</td>
          </tr>
        </tbody>
      </table>
      <p className="m-0 mt-2 text-center text-sm font-black text-[#0F766E]">
        অনুপাত = {data.ratio}
      </p>
    </div>
  );
}
