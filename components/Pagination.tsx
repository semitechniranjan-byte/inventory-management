import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export const PER_PAGE = 10;

export function pageNumber(v: string | undefined) {
  const n = Math.floor(Number(v));
  return n > 0 ? n : 1;
}

/** Prev / numbers / Next for a table. Keeps the page's other filters in the URL. */
export default function Pagination({
  page, total, perPage = PER_PAGE, params = {}, param = "page",
}: { page: number; total: number; perPage?: number; params?: Record<string, string | undefined>; param?: string }) {
  const pages = Math.max(1, Math.ceil(total / perPage));
  if (total === 0) return null;
  const href = (p: number) => {
    const q = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) if (v && k !== param) q.set(k, v);
    if (p > 1) q.set(param, String(p));
    const s = q.toString();
    return s ? `?${s}` : "?";
  };
  // a short window of page numbers around the current page
  const start = Math.max(1, Math.min(page - 2, pages - 4));
  const nums = Array.from({ length: Math.min(5, pages) }, (_, i) => start + i);
  const from = (page - 1) * perPage + 1;
  const to = Math.min(page * perPage, total);
  const btn = "inline-flex h-8 min-w-8 items-center justify-center rounded-md border px-2 text-sm";

  return (
    <nav className="flex flex-wrap items-center justify-between gap-2 border-t border-black/5 px-3 py-2.5 print:hidden" aria-label="Pagination">
      <span className="text-xs text-ink-2">
        Showing <b className="text-ink">{from}–{to}</b> of <b className="text-ink">{total.toLocaleString("en-IN")}</b>
      </span>
      {pages > 1 && (
        <div className="flex items-center gap-1">
          {page > 1 ? (
            <Link href={href(page - 1)} scroll={false} className={`${btn} border-black/10 bg-white hover:bg-slate-50`} aria-label="Previous page"><ChevronLeft className="h-4 w-4" /></Link>
          ) : (
            <span className={`${btn} border-black/5 text-ink-2/40`}><ChevronLeft className="h-4 w-4" /></span>
          )}
          {nums.map((n) => (
            <Link
              key={n}
              href={href(n)}
              scroll={false}
              aria-current={n === page ? "page" : undefined}
              className={`${btn} ${n === page ? "border-brand bg-brand font-medium text-white" : "border-black/10 bg-white hover:bg-slate-50"} ${Math.abs(n - page) > 1 ? "hidden sm:inline-flex" : ""}`}
            >
              {n}
            </Link>
          ))}
          {page < pages ? (
            <Link href={href(page + 1)} scroll={false} className={`${btn} border-black/10 bg-white hover:bg-slate-50`} aria-label="Next page"><ChevronRight className="h-4 w-4" /></Link>
          ) : (
            <span className={`${btn} border-black/5 text-ink-2/40`}><ChevronRight className="h-4 w-4" /></span>
          )}
        </div>
      )}
    </nav>
  );
}
