import StockForm from "@/components/StockForm";
import { PageHeader } from "@/components/ui";
import { getProductInsights } from "@/lib/inventory";
import { prisma } from "@/lib/prisma";
import { dateTime, money } from "@/lib/format";
import { getSession } from "@/lib/session";
import StockEntryRow from "@/components/StockEntryRow";
import Pagination, { pageNumber, PER_PAGE } from "@/components/Pagination";

export default async function Stock({ searchParams }: { searchParams: Promise<{ product?: string; page?: string }> }) {
  const sp = await searchParams;
  const selected = Number(sp.product || 0) || undefined;
  const page = pageNumber(sp.page);
  const isAdmin = (await getSession())?.role === "ADMIN";
  const [insights, entries, suppliers, entryCount] = await Promise.all([
    getProductInsights(),
    prisma.stockEntry.findMany({ orderBy: { createdAt: "desc" }, take: PER_PAGE, skip: (page - 1) * PER_PAGE, include: { product: true } }),
    prisma.supplier.findMany({ orderBy: { name: "asc" }, select: { name: true } }),
    prisma.stockEntry.count(),
  ]);
  const sel = insights.find((p) => p.id === selected);
  return (
    <>
      <PageHeader title="Stock in" subtitle="Record new stock received from suppliers" />
      <div className="grid gap-4 lg:grid-cols-[380px_1fr]">
        <div>
          <StockForm
            key={selected ?? 0}
            products={insights.map((p) => ({ id: p.id, name: p.name, sku: p.sku, stock: p.stock, unit: p.unit, costPrice: p.costPrice, altUnit: p.altUnit, altFactor: p.altFactor }))}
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
          <table className="m-hide-1 m-hide-4 m-hide-5 w-full md:min-w-[560px]">
            <thead className="border-y border-black/5 bg-slate-50">
              <tr><th className="th">Date</th><th className="th">Product</th><th className="th text-right">Qty</th><th className="th text-right">Cost</th><th className="th">Supplier</th><th className="th" /></tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {entries.map((e) => (
                <StockEntryRow
                  key={e.id}
                  isAdmin={isAdmin}
                  e={{
                    id: e.id, date: dateTime(e.createdAt), productId: e.productId, productName: e.product.name, unit: e.product.unit,
                    quantity: e.quantity, unitCost: Number(e.unitCost), supplier: e.supplier, note: e.note,
                    costText: money(Number(e.unitCost) * e.quantity),
                  }}
                />
              ))}
            </tbody>
          </table>
          <Pagination page={page} total={entryCount} params={{ product: sp.product }} />
        </div>
      </div>
    </>
  );
}
