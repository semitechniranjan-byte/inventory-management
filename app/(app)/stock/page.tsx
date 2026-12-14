import Link from "next/link";
import StockForm from "@/components/StockForm";
import { PageHeader } from "@/components/ui";
import { getProductInsights } from "@/lib/inventory";
import { prisma } from "@/lib/prisma";
import { dateTime, money, num } from "@/lib/format";

export default async function Stock({ searchParams }: { searchParams: Promise<{ product?: string }> }) {
  const sp = await searchParams;
  const selected = Number(sp.product || 0) || undefined;
  const [insights, entries, suppliers] = await Promise.all([
    getProductInsights(),
    prisma.stockEntry.findMany({ orderBy: { createdAt: "desc" }, take: 40, include: { product: true } }),
    prisma.supplier.findMany({ orderBy: { name: "asc" }, select: { name: true } }),
  ]);
  const sel = insights.find((p) => p.id === selected);
  return (
    <>
      <PageHeader title="Stock in" subtitle="Record new stock received from suppliers" />
      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        <div>
          <StockForm
            key={selected ?? 0}
            products={insights.map((p) => ({ id: p.id, name: p.name, sku: p.sku, stock: p.stock, unit: p.unit, costPrice: p.costPrice }))}
            suppliers={suppliers.map((s) => s.name)}
            selected={selected}
            suggestedQty={sel && sel.status !== "ok" ? sel.suggestedOrderQty : undefined}
          />
          {sel && sel.status !== "ok" && (
            <p className="mt-2 text-xs text-ink-2">Suggested quantity <b>{sel.suggestedOrderQty}</b> covers delivery time + 30 days of sales.</p>
          )}
        </div>
        <div className="card overflow-x-auto">
          <h2 className="p-4 pb-2 font-semibold">Recent stock received</h2>
          <table className="w-full min-w-[560px]">
            <thead className="border-y border-black/5 bg-slate-50">
              <tr><th className="th">Date</th><th className="th">Product</th><th className="th text-right">Qty</th><th className="th text-right">Cost</th><th className="th">Supplier</th></tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {entries.map((e) => (
                <tr key={e.id}>
                  <td className="td text-ink-2">{dateTime(e.createdAt)}</td>
                  <td className="td"><Link href={`/products/${e.productId}`} className="hover:underline">{e.product.name}</Link></td>
                  <td className="td tabular text-right">+{num(e.quantity)} <span className="text-xs text-ink-2">{e.product.unit}</span></td>
                  <td className="td tabular text-right">{money(Number(e.unitCost) * e.quantity)}</td>
                  <td className="td">{e.supplier ?? <span className="text-ink-2">{e.note ?? "—"}</span>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}
