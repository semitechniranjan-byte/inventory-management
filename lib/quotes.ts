const DAY = 86400000;

/** OPEN quotations past their validity show as Expired (they can still be billed). */
export function quoteStatus(q: { status: string; createdAt: Date; validDays: number }) {
  if (q.status === "CONVERTED") return { label: "Billed", cls: "bg-emerald-50 text-emerald-700" };
  if (q.status === "CANCELLED") return { label: "Cancelled", cls: "bg-slate-100 text-ink-2" };
  if (Date.now() > +q.createdAt + q.validDays * DAY) return { label: "Expired", cls: "bg-amber-50 text-amber-800" };
  return { label: "Open", cls: "bg-brand/10 text-brand" };
}

export const validTill = (q: { createdAt: Date; validDays: number }) => new Date(+q.createdAt + q.validDays * DAY);
