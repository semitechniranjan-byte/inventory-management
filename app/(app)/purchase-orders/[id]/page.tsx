import { ArrowLeft, Ban, MessageCircle, PackageCheck, Plus, Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { qtyLabel } from "@/lib/units";
import { notFound } from "next/navigation";
import POStatus from "@/components/POStatus";
import ConfirmButton from "@/components/ConfirmButton";
import PrintButton from "@/components/PrintButton";
import { addPOItem, deletePO, setPOStatus, updatePOItems } from "@/app/actions/purchase-orders";
import { prisma } from "@/lib/prisma";
import { getSettings } from "@/lib/settings";
import { waLink } from "@/lib/whatsapp";
import { date, money, money2, num } from "@/lib/format";

function StatusButton({ id, status, label, cls, icon }: { id: number; status: string; label: string; cls: string; icon?: React.ReactNode }) {
  return (
    <form action={setPOStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <button className={cls}>{icon}{label}</button>
    </form>
  );
}

export default async function PODetail({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if (!id) notFound();
  const [po, suppliers, products, shop] = await Promise.all([
    prisma.purchaseOrder.findUnique({ where: { id }, include: { supplier: true, items: { include: { product: true }, orderBy: { id: "asc" } } } }),
    prisma.supplier.findMany({ orderBy: { name: "asc" } }),
    prisma.product.findMany({ where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, sku: true, stock: true, unit: true, altUnit: true, altFactor: true } }),
    getSettings(),
  ]);
  if (!po) notFound();
  const draft = po.status === "DRAFT";
  const total = po.items.reduce((a, i) => a + i.quantity * Number(i.unitCost), 0);
  const waText = [
    `*Purchase order ${po.poNo}*`,
    `From: ${shop.shopName}${shop.phone ? ` (${shop.phone})` : ""}`,
    "",
    ...po.items.map((i) => `• ${i.product.name} (${i.product.sku}) – ${qtyLabel(i.quantity, i.product)}`),
    "",
    po.note ?? "",
    "Please confirm availability and delivery date. Thank you.",
  ].join("\n");

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <Link href="/purchase-orders" className="btn-ghost"><ArrowLeft className="h-4 w-4" /> All orders</Link>
        <PrintButton />
        {po.items.length > 0 && po.status !== "CANCELLED" && (
          <a href={waLink(po.supplier?.phone, waText)} target="_blank" rel="noopener noreferrer" className="btn-ghost"><MessageCircle className="h-4 w-4" /> Send to supplier on WhatsApp</a>
        )}
        <div className="ml-auto flex flex-wrap gap-2">
          {draft && po.items.length > 0 && <StatusButton id={po.id} status="ORDERED" label="Mark as ordered" icon={<Send className="h-4 w-4" />} cls="btn-primary" />}
          {(po.status === "ORDERED" || draft) && po.items.length > 0 && <StatusButton id={po.id} status="RECEIVED" label="Goods received – add to stock" icon={<PackageCheck className="h-4 w-4" />} cls={po.status === "ORDERED" ? "btn-primary" : "btn-ghost"} />}
          {po.status !== "RECEIVED" && po.status !== "CANCELLED" && <StatusButton id={po.id} status="CANCELLED" label="Cancel order" icon={<Ban className="h-4 w-4" />} cls="btn-danger" />}
          {po.status !== "RECEIVED" && (
            <form action={deletePO}><input type="hidden" name="id" value={po.id} /><ConfirmButton message={`Delete purchase order ${po.poNo}?`} className="btn-danger" title="Delete order"><Trash2 className="h-4 w-4" /> Delete</ConfirmButton></form>
          )}
        </div>
      </div>

      <div className="card p-6 print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-wrap justify-between gap-4 border-b border-black/10 pb-4">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-2">Purchase order</div>
            <div className="text-xl font-semibold">{po.poNo}</div>
            <div className="mt-1"><POStatus status={po.status} /></div>
          </div>
          <div className="text-right text-sm">
            <div className="font-semibold">{shop.shopName}</div>
            {shop.address && <div className="max-w-xs text-xs text-ink-2">{shop.address}</div>}
            {shop.gstin && <div className="text-xs">GSTIN {shop.gstin}</div>}
            <div className="mt-1 text-xs text-ink-2">
              Created {date(po.createdAt)}
              {po.orderedAt && <> · Ordered {date(po.orderedAt)}</>}
              {po.receivedAt && <> · Received {date(po.receivedAt)}</>}
            </div>
          </div>
        </div>

        <form action={updatePOItems}>
          <input type="hidden" name="orderId" value={po.id} />
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div>
              <label className="label">Supplier</label>
              {draft ? (
                <select name="supplierId" defaultValue={po.supplierId ?? ""} className="input">
                  <option value="">— None —</option>
                  {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
                </select>
              ) : (
                <div className="text-sm">{po.supplier?.name ?? "—"}{po.supplier?.phone ? ` · ${po.supplier.phone}` : ""}</div>
              )}
            </div>
            <div>
              <label className="label">Note</label>
              {draft ? <input name="note" defaultValue={po.note ?? ""} className="input" /> : <div className="text-sm">{po.note ?? "—"}</div>}
            </div>
          </div>

          <div className="-mx-1 mt-4 overflow-x-auto px-1">
          <table className="w-full">
            <thead className="border-y border-black/10">
              <tr><th className="th">Product</th><th className="th hidden text-right md:table-cell">In stock</th><th className="th text-right">Order qty</th><th className="th text-right">Unit cost</th><th className="th text-right">Amount</th></tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {po.items.map((i) => (
                <tr key={i.id}>
                  <td className="td"><Link href={`/products/${i.productId}`} className="font-medium hover:underline">{i.product.name}</Link><div className="text-xs text-ink-2">{i.product.sku}</div></td>
                  <td className="td tabular hidden text-right text-ink-2 md:table-cell">{num(i.product.stock)} {i.product.unit}</td>
                  <td className="td tabular text-right">
                    {draft ? <><input name={`qty_${i.id}`} type="number" min={0} defaultValue={i.quantity} className="input ml-auto w-20 text-right md:w-24" /><div className="mt-0.5 text-[11px] text-ink-2">{qtyLabel(i.quantity, i.product)}</div></> : qtyLabel(i.quantity, i.product)}
                  </td>
                  <td className="td tabular text-right">
                    {draft ? <input name={`cost_${i.id}`} type="number" min={0} step="0.01" defaultValue={Number(i.unitCost)} className="input w-24 text-right md:w-32" /> : money2(Number(i.unitCost))}
                  </td>
                  <td className="td tabular text-right">{money(i.quantity * Number(i.unitCost))}</td>
                </tr>
              ))}
              {!po.items.length && <tr><td colSpan={5} className="td py-8 text-center text-ink-2">No items yet – add products below.</td></tr>}
            </tbody>
            <tfoot className="border-t border-black/10">
              <tr><td colSpan={4} className="td font-semibold">Total</td><td className="td tabular text-right text-lg font-semibold">{money(total)}</td></tr>
            </tfoot>
          </table>
          </div>
          {draft && po.items.length > 0 && (
            <div className="mt-2 flex items-center gap-3 print:hidden">
              <button className="btn-ghost">Save changes</button>
              <span className="text-xs text-ink-2">Set qty to 0 to remove a line.</span>
            </div>
          )}
        </form>

        {draft && (
          <form action={addPOItem} className="mt-4 flex flex-wrap items-end gap-2 border-t border-black/5 pt-4 print:hidden">
            <input type="hidden" name="orderId" value={po.id} />
            <div className="w-full flex-1 md:min-w-60">
              <label className="label">Add product</label>
              <select name="productId" required className="input" defaultValue="">
                <option value="" disabled>Select…</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku}) – {p.stock} {p.unit} in stock{p.altUnit && p.altFactor ? ` · 1 ${p.altUnit} = ${p.altFactor} ${p.unit}` : ""}</option>)}
              </select>
            </div>
            <div className="w-24"><label className="label">Qty</label><input name="quantity" type="number" min={1} defaultValue={1} className="input" /></div>
            {products.some((p) => p.altUnit && p.altFactor) && (
              <div className="w-36"><label className="label">Unit</label>
                <select name="uom" className="input" defaultValue="base">
                  <option value="base">Base unit</option>
                  <option value="alt">Bigger unit (ton etc.)</option>
                </select>
              </div>
            )}
            <button className="btn-ghost"><Plus className="h-4 w-4" /> Add</button>
          </form>
        )}
      </div>
    </div>
  );
}
