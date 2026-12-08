// Shared loading skeleton — pages must show this while data loads, never a
// bare "0" / "nothing found" empty state before the fetch resolves.
export default function LoadingSkeleton({
  rows = 3,
  label = 'লোড হচ্ছে...',
}: {
  rows?: number;
  label?: string;
}) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label={label}>
      <div className="h-8 w-2/3 animate-pulse rounded-xl bg-slate-200" />
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="h-4 w-1/2 animate-pulse rounded bg-slate-200" />
          <div className="mt-3 h-3 w-full animate-pulse rounded bg-slate-100" />
          <div className="mt-2 h-3 w-3/4 animate-pulse rounded bg-slate-100" />
        </div>
      ))}
      <p className="text-center text-xs font-bold text-slate-400">{label}</p>
    </div>
  );
}

export function PageSkeleton({ label = 'লোড হচ্ছে...' }: { label?: string }) {
  return (
    <div className="mx-auto flex min-h-[70vh] w-full max-w-4xl flex-col justify-center px-4 py-10">
      <LoadingSkeleton rows={4} label={label} />
    </div>
  );
}
