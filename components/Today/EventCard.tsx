import { toBnDigits } from '../../lib/bn-digits';

const CATEGORY_EMOJI: Record<string, string> = {
  national: '🇧🇩',
  liberation: '🎖️',
  constitution: '⚖️',
  literature: '📖',
  international: '🌍',
  banking: '🏦',
  science: '🔬',
  person: '👤',
};

export default function EventCard({ event }: { event: any }) {
  return (
    <article className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-xs">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-2 min-w-0">
          <span className="text-lg leading-none mt-0.5">
            {CATEGORY_EMOJI[event.category] || '📅'}
          </span>
          <h3 className="font-black text-gray-900 text-sm sm:text-base m-0 leading-snug">
            {event.titleBn}
          </h3>
        </div>
        {event.year ? (
          <span className="shrink-0 text-[11px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5">
            {toBnDigits(event.year)}
          </span>
        ) : null}
      </div>

      <p className="text-xs sm:text-sm text-gray-600 leading-relaxed mt-2 mb-0">
        {event.summaryBn}
      </p>

      {event.examNoteBn ? (
        <p className="text-[11px] text-amber-900 bg-amber-50 border border-amber-100 rounded-lg px-2.5 py-1.5 mt-2 mb-0 leading-relaxed">
          📌 {event.examNoteBn}
        </p>
      ) : null}

      {event.sourceUrl ? (
        <a
          href={event.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-block text-[10px] text-gray-400 hover:text-emerald-700 mt-2"
        >
          সূত্র: {event.sourceName}
        </a>
      ) : null}
    </article>
  );
}
