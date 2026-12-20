import { parseCircularNote, linkifyParts, type NoteBlock } from '../../lib/circulars/note-blocks';
import { toBnDigits } from '../../lib/bn-digits';

function LinkedText({ text }: { text: string }) {
  return (
    <>
      {linkifyParts(text).map((part, i) =>
        part.type === 'link' ? (
          <a
            key={i}
            href={part.href}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#0B5A54] underline decoration-[#C5A880] underline-offset-2 transition-colors hover:decoration-[#0B5A54]"
          >
            {part.value}
          </a>
        ) : (
          <span key={i}>{part.value}</span>
        )
      )}
    </>
  );
}

function BlockBody({ block }: { block: NoteBlock }) {
  if (block.type === 'paragraph') {
    return <p className="m-0 text-sm leading-7 text-[#1A2E2A]/80"><LinkedText text={block.text} /></p>;
  }
  if (block.type === 'bullets') {
    return (
      <ul className="m-0 list-none space-y-1.5 p-0 text-sm leading-6 text-[#1A2E2A]/85">
        {block.items.map((item, i) => (
          <li key={i} className="flex gap-2">
            <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-[#C5A880]" aria-hidden="true" />
            <span><LinkedText text={item} /></span>
          </li>
        ))}
      </ul>
    );
  }
  if (block.type === 'steps') {
    return (
      <ol className="m-0 list-none space-y-2 p-0 text-sm leading-6 text-[#1A2E2A]/85">
        {block.items.map((item, i) => (
          <li key={i} className="flex gap-2.5">
            <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0B5A54] text-[10px] font-black text-white">
              {toBnDigits(i + 1)}
            </span>
            <span><LinkedText text={item} /></span>
          </li>
        ))}
      </ol>
    );
  }
  if (block.type === 'faq') {
    return (
      <div className="space-y-2.5">
        {block.items.map((item, i) => (
          <div key={i} className="rounded-xl border border-[#E7DFD0] bg-[#FFFDF6] p-3">
            <h4 className="m-0 text-xs font-black text-[#0B5A54]">{item.question}</h4>
            <p className="m-0 mt-1 text-xs leading-6 text-[#1A2E2A]/80"><LinkedText text={item.answer} /></p>
          </div>
        ))}
      </div>
    );
  }
  if (block.type === 'source') {
    return (
      <p className="m-0 rounded-xl bg-[#FBF7EF] px-3 py-2 text-[11px] leading-6 text-[#1A2E2A]/70">
        <strong className="text-[#1A2E2A]">মূল বিজ্ঞপ্তি:</strong> <LinkedText text={block.text} />
      </p>
    );
  }
  return null;
}

/** Structured renderer for the long plain-text note on a circular. */
export default function CircularNote({ note }: { note: string }) {
  const blocks = parseCircularNote(note);
  if (!blocks.length) return null;

  const sections: Array<{ heading: string; blocks: NoteBlock[] }> = [];
  let current: { heading: string; blocks: NoteBlock[] } = { heading: '', blocks: [] };
  for (const block of blocks) {
    if (block.type === 'heading') {
      if (current.heading || current.blocks.length) sections.push(current);
      current = { heading: block.text, blocks: [] };
    } else {
      current.blocks.push(block);
    }
  }
  if (current.heading || current.blocks.length) sections.push(current);

  let headingIndex = 0;

  return (
    <section aria-labelledby="circular-note-heading" className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <h2 id="circular-note-heading" className="m-0 text-lg font-black text-[#1A2E2A]">
          বিজ্ঞপ্তির বিস্তারিত
        </h2>
        <span className="text-[10px] font-semibold text-[#1A2E2A]/50">মূল নোট থেকে সাজানো</span>
      </div>

      {sections.map((section, si) => {
        if (!section.heading && section.blocks.length) {
          return (
            <div key={si} className="rounded-2xl border border-[#C5A880]/40 bg-white p-4 sm:p-5">
              {section.blocks.map((b, i) => <BlockBody key={i} block={b} />)}
            </div>
          );
        }
        headingIndex += 1;
        return (
          <section
            key={si}
            aria-labelledby={`note-section-${si}`}
            className="overflow-hidden rounded-2xl border border-[#C5A880]/45 bg-white"
          >
            <header className="flex items-center gap-2.5 border-b border-[#E7DFD0] bg-[#FBF7EF] px-4 py-3 sm:px-5">
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#0B5A54] text-[10px] font-black text-[#FFF9EE]">
                {toBnDigits(headingIndex)}
              </span>
              <h3 id={`note-section-${si}`} className="m-0 text-sm font-black text-[#1A2E2A] sm:text-base">
                {section.heading}
              </h3>
            </header>
            <div className="space-y-3 px-4 py-4 sm:px-5">
              {section.blocks.map((b, i) => <BlockBody key={i} block={b} />)}
            </div>
          </section>
        );
      })}
    </section>
  );
}
