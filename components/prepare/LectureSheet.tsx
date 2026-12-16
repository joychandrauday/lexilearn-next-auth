import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  GraduationCap,
  History,
  Lightbulb,
  ListOrdered,
  Sparkles,
} from 'lucide-react';
import { toBnDigits } from '../../lib/bn-digits';

/**
 * Lecture-sheet rendering for a topic note body.
 *
 * The importer stores notes as plain text: headings are standalone lines,
 * numbered/bulleted items follow, traps/tricks are separate arrays.
 * This component parses that structure into a colorful lecture sheet:
 * gradient title band, icon section cards, numbered badges, bullet rows.
 * Content is rendered verbatim (no wording changes).
 */

interface LectureSheetProps {
  titleEn: string;
  subjectLabelEn?: string;
  priorityLabel?: string | null;
  statsLine?: string | null;
  masteryLine?: string | null;
  noteBn: string;
  tricks?: string[];
  traps?: string[];
}

type Block =
  | { type: 'heading'; text: string }
  | { type: 'para'; text: string }
  | { type: 'numbered'; items: string[] }
  | { type: 'bullets'; items: string[] };

function isHeadingLine(line: string): boolean {
  const t = line.trim();
  if (!t) return false;
  if (/^\d+\.\s/.test(t) || /^[-*]\s/.test(t)) return false;
  if (t.length > 72) return false;
  if (/[।.?]$/.test(t)) return false;
  // Heading-like: short lines that are followed by blank/list content are
  // handled by the parser; here we only use lexical shape.
  return true;
}

function parseBlocks(noteBn: string): Block[] {
  const lines = String(noteBn).split('\n');
  const blocks: Block[] = [];
  let paraBuf: string[] = [];
  let numBuf: string[] | null = null;
  let bulletBuf: string[] | null = null;

  const flushPara = () => {
    const text = paraBuf.join(' ').trim();
    if (text) blocks.push({ type: 'para', text });
    paraBuf = [];
  };
  const flushLists = () => {
    if (numBuf?.length) blocks.push({ type: 'numbered', items: numBuf });
    if (bulletBuf?.length) blocks.push({ type: 'bullets', items: bulletBuf });
    numBuf = null;
    bulletBuf = null;
  };
  const flushAll = () => { flushPara(); flushLists(); };

  for (const raw of lines) {
    const line = raw.trimEnd();
    const t = line.trim();
    if (!t) { flushAll(); continue; }

    const numMatch = t.match(/^(\d+)[.)]\s+(.*)$/);
    if (numMatch) {
      flushPara();
      if (!numBuf) { flushLists(); numBuf = []; }
      bulletBuf = null;
      numBuf.push(numMatch[2]);
      continue;
    }
    if (/^[-*]\s+/.test(t)) {
      flushPara();
      if (!bulletBuf) { flushLists(); bulletBuf = []; }
      numBuf = null;
      bulletBuf.push(t.replace(/^[-*]\s+/, ''));
      continue;
    }
    if (isHeadingLine(t) && !numBuf && !bulletBuf && paraBuf.length === 0) {
      flushAll();
      blocks.push({ type: 'heading', text: t });
      continue;
    }
    if (numBuf) { numBuf[numBuf.length - 1] += ' ' + t; continue; }
    if (bulletBuf) { bulletBuf[bulletBuf.length - 1] += ' ' + t; continue; }
    paraBuf.push(t);
  }
  flushAll();
  return blocks;
}

const PALETTE = [
  { iconBg: 'bg-teal-600', soft: 'bg-teal-50 border-teal-200' },
  { iconBg: 'bg-emerald-600', soft: 'bg-emerald-50 border-emerald-200' },
  { iconBg: 'bg-amber-500', soft: 'bg-amber-50 border-amber-200' },
  { iconBg: 'bg-indigo-600', soft: 'bg-indigo-50 border-indigo-200' },
  { iconBg: 'bg-rose-500', soft: 'bg-rose-50 border-rose-200' },
  { iconBg: 'bg-sky-600', soft: 'bg-sky-50 border-sky-200' },
];

function sectionIcon(text: string) {
  if (/যাচাই|self|পরীক্ষা/i.test(text)) return ClipboardCheck;
  if (/কৌশল|trick|মনে রাখ/i.test(text)) return Lightbulb;
  if (/ফাঁদ|trap/i.test(text)) return AlertTriangle;
  if (/উত্তর|answer/i.test(text)) return CheckCircle2;
  if (/তালিকা|list/i.test(text)) return ListOrdered;
  if (/ইতিহাস|history|তথ্য/i.test(text)) return History;
  return BookOpen;
}

export default function LectureSheet({
  titleEn,
  subjectLabelEn,
  priorityLabel,
  statsLine,
  masteryLine,
  noteBn,
  tricks,
  traps,
}: LectureSheetProps) {
  const blocks = parseBlocks(noteBn);
  const sections: Array<{ heading: string | null; blocks: Block[] }> = [];
  for (const b of blocks) {
    if (b.type === 'heading') sections.push({ heading: b.text, blocks: [] });
    else {
      if (!sections.length) sections.push({ heading: null, blocks: [] });
      sections[sections.length - 1].blocks.push(b);
    }
  }

  return (
    <div className="space-y-4">
      {/* Lecture header band */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-teal-800 via-emerald-700 to-teal-500 text-white p-6 sm:p-8 shadow-md">
        <div className="absolute -top-10 -right-6 w-44 h-44 rounded-full bg-white/10 blur-2xl pointer-events-none" />
        <div className="absolute -bottom-14 -left-4 w-40 h-40 rounded-full bg-emerald-300/20 blur-2xl pointer-events-none" />
        <div className="relative">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-black px-2.5 py-1 rounded-full bg-white/20 border border-white/30">
              <GraduationCap className="w-3.5 h-3.5" />
              লেকচার শিট
            </span>
            {subjectLabelEn && (
              <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-white/15 border border-white/25">
                {subjectLabelEn}
              </span>
            )}
            {priorityLabel && (
              <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-amber-400 text-amber-950">
                {priorityLabel}
              </span>
            )}
          </div>
          <h1 className="m-0 mt-3 text-2xl sm:text-3xl font-black leading-tight">{titleEn}</h1>
          {statsLine && <p className="m-0 mt-2 text-sm text-emerald-50/90 leading-relaxed">{statsLine}</p>}
          {masteryLine && <p className="m-0 mt-1 text-xs font-bold text-amber-200">{masteryLine}</p>}
        </div>
      </div>

      {/* Sections */}
      {sections.filter((s) => s.blocks.length > 0).map((sec, si) => {
        const Icon = sec.heading ? sectionIcon(sec.heading) : Sparkles;
        const pal = PALETTE[si % PALETTE.length];
        const isIntro = si === 0 && !sec.heading;
        return (
          <section key={si} className={`bg-white border rounded-2xl p-5 sm:p-6 shadow-sm ${isIntro ? 'border-teal-100 bg-teal-50/40' : 'border-slate-200'}`}>
            {sec.heading && (
              <header className="flex items-center gap-3">
                <span className={`inline-flex items-center justify-center w-9 h-9 rounded-xl text-white shadow-sm shrink-0 ${pal.iconBg}`}>
                  <Icon className="w-5 h-5" />
                </span>
                <h2 className="m-0 text-base sm:text-lg font-black text-slate-900 leading-snug">{sec.heading}</h2>
              </header>
            )}
            <div className={sec.heading ? 'mt-4 space-y-3' : 'space-y-3'}>
              {sec.blocks.map((b, bi) => {
                if (b.type === 'para') {
                  return (
                    <p key={bi} className="m-0 text-[15px] leading-relaxed text-slate-800">
                      {b.text}
                    </p>
                  );
                }
                if (b.type === 'numbered') {
                  return (
                    <ol key={bi} className="m-0 p-0 list-none space-y-2.5">
                      {b.items.map((item, ii) => (
                        <li key={ii} className="flex gap-3 items-start">
                          <span className={`inline-flex items-center justify-center w-6 h-6 rounded-full text-white text-xs font-black shrink-0 mt-0.5 shadow-sm ${pal.iconBg}`}>
                            {toBnDigits(ii + 1)}
                          </span>
                          <span className="text-[15px] leading-relaxed text-slate-800">{item}</span>
                        </li>
                      ))}
                    </ol>
                  );
                }
                if (b.type === 'bullets') {
                  return (
                    <ul key={bi} className="m-0 p-0 list-none space-y-2">
                      {b.items.map((item, ii) => (
                        <li key={ii} className="flex gap-2.5 items-start">
                          <CheckCircle2 className={`w-5 h-5 shrink-0 mt-0.5 ${pal.iconBg.replace('bg-', 'text-')}`} />
                          <span className="text-[15px] leading-relaxed text-slate-800">{item}</span>
                        </li>
                      ))}
                    </ul>
                  );
                }
                return null;
              })}
            </div>
          </section>
        );
      })}

      {/* Tricks */}
      {Array.isArray(tricks) && tricks.length > 0 && (
        <section className="bg-amber-50 border border-amber-200 rounded-2xl p-5 sm:p-6">
          <header className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-amber-500 text-white shadow-sm shrink-0">
              <Lightbulb className="w-5 h-5" />
            </span>
            <h2 className="m-0 text-base font-black text-amber-900">মনে রাখার ট্রিকস</h2>
          </header>
          <ul className="m-0 mt-3 p-0 list-none space-y-2">
            {tricks.map((t, i) => (
              <li key={i} className="flex gap-2.5 items-start">
                <Sparkles className="w-4 h-4 text-amber-500 shrink-0 mt-1" />
                <span className="text-sm leading-relaxed text-amber-950">{t}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* Traps */}
      {Array.isArray(traps) && traps.length > 0 && (
        <section className="bg-rose-50 border border-rose-200 rounded-2xl p-5 sm:p-6">
          <header className="flex items-center gap-3">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-xl bg-rose-500 text-white shadow-sm shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </span>
            <h2 className="m-0 text-base font-black text-rose-900">সাধারণ ফাঁদ</h2>
          </header>
          <ul className="m-0 mt-3 p-0 list-none space-y-2">
            {traps.map((t, i) => (
              <li key={i} className="flex gap-2.5 items-start">
                <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-1" />
                <span className="text-sm leading-relaxed text-rose-950">{t}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
