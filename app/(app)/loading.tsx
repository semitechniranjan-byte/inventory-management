/** Shown instantly while a page loads, so navigation never feels frozen. */
export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="mb-6 space-y-2">
        <div className="h-7 w-48 rounded-md bg-slate-200" />
        <div className="h-4 w-72 rounded-md bg-slate-200/70" />
      </div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="card h-24 p-4">
            <div className="h-3 w-24 rounded bg-slate-200" />
            <div className="mt-3 h-6 w-32 rounded bg-slate-200" />
          </div>
        ))}
      </div>
      <div className="card mt-4 p-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="flex gap-4 border-b border-black/5 py-3 last:border-0">
            <div className="h-4 flex-1 rounded bg-slate-200" />
            <div className="h-4 w-24 rounded bg-slate-200/70" />
            <div className="h-4 w-20 rounded bg-slate-200/70" />
          </div>
        ))}
      </div>
    </div>
  );
}
