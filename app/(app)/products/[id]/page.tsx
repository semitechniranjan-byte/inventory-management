import { Trash2, Truck } from "lucide-react";
import ConfirmButton from "@/components/ConfirmButton";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProductForm from "@/components/ProductForm";
import { photoUrl } from "@/lib/photo";
import { PageHeader, StatusBadge } from "@/components/ui";
import { deleteProduct, restoreProduct } from "@/app/actions/products";
import { adjustStock } from "@/app/actions/stock";
import { getCategoryOptions, unitOptions } from "@/lib/categories";
import { analyse, ANALYSIS_DAYS } from "@/lib/inventory";
import { prisma } from "@/lib/prisma";
import { date, dateTime, money, num } from "@/lib/format";

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!id) notFound();
  const since = new Date(Date.now() - ANALYSIS_DAYS * 86400000);
  const [p, cats, units, sold30, soldAll, entries, recentSales, suppliers] = await Promise.all([
    prisma.product.findUnique({ where: { id } }),
    getCategoryOptions({ includeInactive: true }),
    unitOptions(),
    prisma.saleItem.aggregate({ where: { productId: id, sale: { createdAt: { gte: since } } }, _sum: { quantity: true } }),
    prisma.saleItem.aggregate({ where: { productId: id }, _sum: { quantity: true, lineTotal: true } }),
    prisma.stockEntry.findMany({ where: { productId: id }, orderBy: { createdAt: "desc" }, take: 8 }),
    prisma.saleItem.findMany({ where: { productId: id }, include: { sale: true }, orderBy: { sale: { createdAt: "desc" } }, take: 8 }),
    prisma.supplier.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!p) notFound();
  const a = analyse({ stock: p.stock, reorderLevel: p.reorderLevel, leadTimeDays: p.leadTimeDays, soldLast30: sold30._sum.quantity ?? 0 });

  return (
    <>
      <PageHeader
        title={p.name}
        subtitle={`${p.sku}${p.active ? "" : " · archived"}`}
        actions={
          p.active ? (
            <>
              <Link href={`/stock?product=${p.id}`} className="btn-primary"><Truck className="h-4 w-4" /> Add stock</Link>
              <form action={deleteProduct}>
                <input type="hidden" name="id" value={p.id} />
                <ConfirmButton message={`Delete "${p.name}"? If it has sales it will be archived instead, so reports stay correct.`} className="btn-danger" title="Delete product">
                  <Trash2 className="h-4 w-4" /> Delete
                </ConfirmButton>
              </form>
            </>
          ) : (
            <form action={restoreProduct}>
              <input type="hidden" name="id" value={p.id} />
              <button className="btn-primary">Restore product</button>
            </form>
          )
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-5">
        <div className="card p-3"><div className="text-xs text-ink-2">In stock</div><div className="tabular text-xl font-semibold">{num(p.stock)} <span className="text-sm font-normal text-ink-2">{p.unit}</span></div>{p.altUnit && p.altFactor ? <div className="text-xs text-ink-2">= {Math.floor(p.stock / p.altFactor)} {p.altUnit}{p.stock % p.altFactor ? ` ${p.stock % p.altFactor} ${p.unit}` : ""}</div> : null}</div>
        <div className="card p-3"><div className="text-xs text-ink-2">Status</div><div className="mt-1"><StatusBadge status={a.status} /></div></div>
        <div className="card p-3"><div className="text-xs text-ink-2">Avg. sold / day</div><div className="tabular text-xl font-semibold">{a.avgDailySales.toFixed(1)}</div></div>
        <div className="card p-3"><div className="text-xs text-ink-2">Runs out</div><div className="text-xl font-semibold">{p.stock === 0 ? "Now" : a.stockoutDate ? date(a.stockoutDate) : "—"}</div></div>
        <div className="card p-3"><div className="text-xs text-ink-2">Total sold</div><div className="tabular text-xl font-semibold">{num(soldAll._sum.quantity ?? 0)}</div><div className="text-xs text-ink-2">{money(Number(soldAll._sum.lineTotal ?? 0))}</div></div>
      </div>

      <div className="space-y-4">
        <ProductForm
          categories={cats.filter((c) => c.active || c.id === p.categoryId)}
          units={units}
          suppliers={suppliers}
          product={{ ...p, costPrice: Number(p.costPrice), sellPrice: Number(p.sellPrice), gstRate: Number(p.gstRate), photoUrl: photoUrl(p) }}
        />
        <div className="grid gap-4 md:grid-cols-3">
          <form action={adjustStock} className="card h-fit space-y-2 p-4">
            <h3 className="font-semibold">Correct stock count</h3>
            <p className="text-xs text-ink-2">After a physical count, set the exact quantity on hand.</p>
            <input type="hidden" name="id" value={p.id} />
            <div className="flex gap-2">
              <input name="stock" type="number" min="0" defaultValue={p.stock} className="input" />
              <button className="btn-ghost">Update</button>
            </div>
          </form>
          <div className="card">
            <h3 className="p-4 pb-2 font-semibold">Recent stock received</h3>
            <ul className="divide-y divide-black/5 text-sm">
              {entries.map((e) => (
                <li key={e.id} className="flex justify-between px-4 py-2">
                  <span><span className="tabular font-medium">+{num(e.quantity)}</span> <span className="text-xs text-ink-2">{e.supplier ?? e.note ?? ""}</span></span>
                  <span className="text-xs text-ink-2">{date(e.createdAt)}</span>
                </li>
              ))}
              {!entries.length && <li className="px-4 py-3 text-ink-2">None yet</li>}
            </ul>
          </div>
          <div className="card">
            <h3 className="p-4 pb-2 font-semibold">Recent sales</h3>
            <ul className="divide-y divide-black/5 text-sm">
              {recentSales.map((s) => (
                <li key={s.id} className="flex justify-between px-4 py-2">
                  <Link href={`/sales/${s.saleId}`} className="hover:underline"><span className="tabular font-medium">−{num(s.quantity)}</span> <span className="text-xs text-ink-2">{s.sale.invoiceNo}</span></Link>
                  <span className="text-xs text-ink-2">{dateTime(s.sale.createdAt)}</span>
                </li>
              ))}
              {!recentSales.length && <li className="px-4 py-3 text-ink-2">None yet</li>}
            </ul>
          </div>
        </div>
      </div>
    </>
  );
}
