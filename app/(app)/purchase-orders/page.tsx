import { Plus, Zap } from "lucide-react";
import Notice from "@/components/Notice";
import Link from "next/link";
import POStatus from "@/components/POStatus";
import { PageHeader } from "@/components/ui";
import { createEmptyPO, createPOsFromAlerts } from "@/app/actions/purchase-orders";
import { prisma } from "@/lib/prisma";
import { date, money, num } from "@/lib/format";
import Pagination, { pageNumber, PER_PAGE } from "@/components/Pagination";

export default async function PurchaseOrders({ searchParams }: { searchParams: Promise<{ msg?: string; status?: string; page?: string }> }) {
  const sp = await searchParams;
  const page = pageNumber(sp.page);
  const where = sp.status ? { status: sp.status } : {};
  const [orders, suppliers, orderCount] = await Promise.all([
    prisma.purchaseOrder.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: PER_PAGE,
      skip: (page - 1) * PER_PAGE,
      include: { supplier: true, items: true },
    }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    prisma.purchaseOrder.count({ where }),
  ]);
  const created = sp.msg?.startsWith("created") ? Number(sp.msg.slice(7)) : 0;
  return (
    <>
      <PageHeader
        title="Purchase orders"
        subtitle="Order stock from suppliers. Receiving an order adds it to stock automatically."
        actions={
          <form action={createPOsFromAlerts}>
            <button className="btn-primary"><Zap className="h-4 w-4" /> Create from re-order alerts</button>
          </form>
        }
      />
      {created > 0 && <Notice tone="success" className="mb-4">Created {created} draft purchase order{created > 1 ? "s" : ""} – one per supplier. Review and send them below.</Notice>}
      {sp.msg === "nothing" && <Notice tone="info" className="mb-4">Nothing to order – every alert item is already on an open purchase order.</Notice>}

      <div className="mb-4 flex flex-wrap items-center gap-2">
        {["", "DRAFT", "ORDERED", "RECEIVED", "CANCELLED"].map((s) => (
          <Link key={s} href={s ? `/purchase-orders?status=${s}` : "/purchase-orders"} className={`rounded-full border px-3 py-1 text-xs ${(sp.status ?? "") === s ? "border-brand bg-brand/10 text-[#1757ac]" : "border-black/10 bg-white text-ink-2"}`}>
            {s ? s[0] + s.slice(1).toLowerCase() : "All"}
          </Link>
        ))}
        <form action={createEmptyPO} className="flex w-full gap-2 md:ml-auto md:w-auto">
          <select name="supplierId" className="input min-w-0 flex-1 py-1.5" defaultValue="" aria-label="Supplier for new order">
            <option value="">No supplier</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <button className="btn-ghost whitespace-nowrap"><Plus className="h-4 w-4" /> Blank order</button>
        </form>
      </div>

      <div className="card overflow-x-auto">
        <ul className="divide-y divide-black/5 md:hidden">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/purchase-orders/${o.id}`} className="block p-4 hover:bg-slate-50">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{o.supplier?.name ?? "No supplier"}</span>
                  <POStatus status={o.status} />
                </div>
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-2">
                  <span className="truncate"><span className="font-medium text-brand">{o.poNo}</span> · {date(o.createdAt)} · {num(o.items.length)} items</span>
                  <span className="tabular shrink-0 text-sm font-semibold text-ink">{money(o.items.reduce((a, i) => a + i.quantity * Number(i.unitCost), 0))}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
        <table className="hidden w-full md:table md:min-w-[640px]">
          <thead className="border-b border-black/5 bg-slate-50">
            <tr><th className="th">PO no.</th><th className="th">Supplier</th><th className="th">Created</th><th className="th text-right">Items</th><th className="th text-right">Value</th><th className="th">Status</th></tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-slate-50">
                <td className="td"><Link href={`/purchase-orders/${o.id}`} className="font-medium text-brand hover:underline">{o.poNo}</Link></td>
                <td className="td">{o.supplier?.name ?? <span className="text-ink-2">—</span>}</td>
                <td className="td text-ink-2">{date(o.createdAt)}</td>
                <td className="td tabular text-right">{num(o.items.length)}</td>
                <td className="td tabular text-right">{money(o.items.reduce((a, i) => a + i.quantity * Number(i.unitCost), 0))}</td>
                <td className="td"><POStatus status={o.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!orders.length && <p className="p-8 text-center text-sm text-ink-2">No purchase orders yet. Click “Create from re-order alerts”.</p>}
        <Pagination page={page} total={orderCount} params={{ status: sp.status }} />
      </div>
    </>
  );
}
