import Link from "next/link";
import { AlertTriangle, CheckCircle2, Clock, XCircle, type LucideIcon } from "lucide-react";
import { STATUS_META, type StockStatus } from "@/lib/inventory";

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-0.5 text-sm text-ink-2">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

const TONE: Record<string, string> = {
  critical: "bg-[#dc3c3d] text-white",
  serious: "bg-[#f18a59] text-white",
  warning: "bg-[#fbb315] text-[#0b0b0b]",
  good: "bg-[#0aac23]/12 text-[#006c10]",
};

const STATUS_ICON: Record<StockStatus, LucideIcon> = { out: XCircle, reorder: AlertTriangle, soon: Clock, ok: CheckCircle2 };

export function StatusBadge({ status }: { status: StockStatus }) {
  const m = STATUS_META[status];
  const Icon = STATUS_ICON[status];
  return (
    <span title={m.help} className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${TONE[m.tone]}`}>
      <Icon className="h-3.5 w-3.5" aria-hidden />
      {m.label}
    </span>
  );
}

export function StatTile({ label, value, sub, href }: { label: string; value: string; sub?: React.ReactNode; href?: string }) {
  const body = (
    <div className="card h-full p-4">
      <div className="text-xs font-medium uppercase tracking-wide text-ink-2">{label}</div>
      <div className="tabular mt-1 text-xl font-semibold sm:text-2xl">{value}</div>
      {sub && <div className="mt-1 text-xs text-ink-2">{sub}</div>}
    </div>
  );
  return href ? <Link href={href} className="block hover:opacity-90">{body}</Link> : body;
}

export function Tabs({ items, current }: { items: { key: string; label: string; href: string }[]; current: string }) {
  return (
    <div className="inline-flex rounded-lg border border-black/10 bg-white p-0.5 text-sm">
      {items.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          scroll={false}
          className={`rounded-md px-3 py-1.5 ${i.key === current ? "bg-brand text-white" : "text-ink-2 hover:text-ink"}`}
        >
          {i.label}
        </Link>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <div className="px-4 py-10 text-center text-sm text-ink-2">{children}</div>;
}
