import { ClipboardList, Send, Truck, Zap } from "lucide-react";
import Link from "next/link";
import { PageHeader, StatusBadge } from "@/components/ui";
import { getAlerts, STATUS_META, type StockStatus } from "@/lib/inventory";
import { createPOsFromAlerts } from "@/app/actions/purchase-orders";
import { getSession } from "@/lib/session";
import { date, money, num } from "@/lib/format";
import Pagination, { pageNumber, PER_PAGE } from "@/components/Pagination";

export default async function Alerts({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const page = pageNumber((await searchParams).page);
  const [alerts, session] = await Promise.all([getAlerts(), getSession()]);
  const isAdmin = session?.role === "ADMIN";
  const toOrder = alerts.filter((a) => a.onOrder === 0).length;
  const counts = alerts.reduce((a, p) => ({ ...a, [p.status]: (a[p.status] ?? 0) + 1 }), {} as Record<StockStatus, number>);
  const orderValue = alerts.reduce((a, p) => a + p.suggestedOrderQty * p.costPrice, 0);

  return (
    <>
      <PageHeader
        title="Re-order alerts"
        subtitle="Products to purchase before they run out – calculated from the last 30 days of sales and each supplier's delivery time"
        actions={
          isAdmin && toOrder > 0 ? (
            <form action={createPOsFromAlerts}>
              <button className="btn-primary"><Zap className="h-4 w-4" /> Create purchase orders ({toOrder} items)</button>
            </form>
          ) : isAdmin ? (
            <Link href="/purchase-orders" className="btn-ghost"><ClipboardList className="h-4 w-4" /> Purchase orders</Link>
          ) : undefined
        }
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        {(["out", "reorder", "soon"] as StockStatus[]).map((s) => (
          <div key={s} className="card p-4">
            <StatusBadge status={s} />
            <div className="tabular mt-2 text-2xl font-semibold">{counts[s] ?? 0}</div>
            <div className="text-xs text-ink-2">{STATUS_META[s].help}</div>
          </div>
        ))}
        <div className="card p-4">
          <div className="text-xs font-medium uppercase tracking-wide text-ink-2">Suggested purchase</div>
          <div className="tabular mt-2 text-2xl font-semibold">{money(orderValue)}</div>
          <div className="text-xs text-ink-2">at current cost prices</div>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <ul className="divide-y divide-black/5 md:hidden">
          {alerts.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((p) => (
            <li key={p.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  {isAdmin ? <Link href={`/products/${p.id}`} className="font-medium leading-snug hover:underline">{p.name}</Link> : <span className="font-medium leading-snug">{p.name}</span>}
                  <div className="mt-0.5 text-xs text-ink-2">{p.mainCategoryName} › {p.categoryName} · delivery {p.leadTimeDays}d</div>
                </div>
                <StatusBadge status={p.status} />
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center">
                <div><div className="tabular text-sm font-semibold">{num(p.stock)} <span className="text-xs font-normal text-ink-2">{p.unit}</span></div><div className="text-[11px] text-ink-2">In stock</div></div>
                <div><div className={`text-sm font-semibold ${p.stock === 0 ? "text-[#b42324]" : ""}`}>{p.stock === 0 ? "Now" : p.daysLeft !== null ? `~${Math.max(1, Math.round(p.daysLeft))} days` : "—"}</div><div className="text-[11px] text-ink-2">Runs out</div></div>
                <div><div className="tabular text-sm font-semibold">{num(p.suggestedOrderQty)}</div><div className="text-[11px] text-ink-2">Order qty</div></div>
              </div>
              <div className="mt-3 flex items-center justify-between gap-2">
                <span className="text-xs text-ink-2">{p.onOrder ? `${num(p.onOrder)} already on order` : p.orderByDate && p.orderByDate.getTime() - Date.now() >= 86400000 ? `Order by ${date(p.orderByDate)}` : "Order today"}</span>
                <Link href={`/stock?product=${p.id}`} className="btn-ghost px-3 py-1.5 text-xs"><Truck className="h-3.5 w-3.5" /> Receive stock</Link>
              </div>
            </li>
          ))}
        </ul>
        <table className="hidden w-full md:table md:min-w-[980px]">
          <thead className="border-b border-black/5 bg-slate-50">
            <tr>
              <th className="th">Product</th>
              <th className="th text-right">In stock</th>
              <th className="th text-right">Min. level</th>
              <th className="th text-right">Sells / day</th>
              <th className="th">Runs out</th>
              <th className="th">Order by</th>
              <th className="th text-right">On order</th>
              <th className="th text-right">Suggested qty</th>
              <th className="th">Status</th>
              <th className="th" />
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {alerts.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="td">
                  {isAdmin ? <Link href={`/products/${p.id}`} className="font-medium hover:underline">{p.name}</Link> : <span className="font-medium">{p.name}</span>}
                  <div className="text-xs text-ink-2">{p.mainCategoryName} › {p.categoryName} · delivery {p.leadTimeDays}d</div>
                </td>
                <td className="td tabular text-right font-semibold">{num(p.stock)} <span className="text-xs font-normal text-ink-2">{p.unit}</span></td>
                <td className="td tabular text-right">{num(p.reorderLevel)}</td>
                <td className="td tabular text-right">{p.avgDailySales.toFixed(1)}</td>
                <td className="td text-sm">{p.stock === 0 ? <b className="text-[#b42324]">Already out</b> : p.stockoutDate ? `${date(p.stockoutDate)} (~${Math.max(1, Math.round(p.daysLeft!))}d)` : "—"}</td>
                <td className="td text-sm">{p.orderByDate ? (p.orderByDate.getTime() - Date.now() < 86400000 ? <b>Today</b> : date(p.orderByDate)) : <b>Today</b>}</td>
                <td className="td tabular text-right">{p.onOrder ? <Link href={isAdmin ? "/purchase-orders" : "/alerts"} className="inline-flex items-center gap-1 text-[#1757ac] hover:underline"><Send className="h-3.5 w-3.5" /> {num(p.onOrder)}</Link> : <span className="text-ink-2">—</span>}</td>
                <td className="td tabular text-right font-semibold">{num(p.suggestedOrderQty)}</td>
                <td className="td"><StatusBadge status={p.status} /></td>
                <td className="td"><Link href={`/stock?product=${p.id}`} className="btn-ghost px-2.5 py-1 text-xs">Receive</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!alerts.length && <p className="p-10 text-center text-sm text-ink-2">Everything is well stocked.</p>}
        <Pagination page={page} total={alerts.length} />
      </div>
      <p className="mt-3 text-xs text-ink-2">
        How it works: <b>Order now</b> = stock is at/below the minimum level or will run out before the supplier can deliver.
        <b> Order soon</b> = stock will run out within delivery time + 7 days. Suggested qty covers delivery time + 30 days of sales plus the minimum level.
      </p>
    </>
  );
}
