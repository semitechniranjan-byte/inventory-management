import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, MessageCircle, Truck } from "lucide-react";
import { PageHeader } from "@/components/ui";
import ConfirmButton from "@/components/ConfirmButton";
import SupplierPaymentForm from "@/components/SupplierPaymentForm";
import Pagination, { pageNumber, PER_PAGE } from "@/components/Pagination";
import { deleteSupplierPayment } from "@/app/actions/suppliers";
import { prisma } from "@/lib/prisma";
import { dateTime, money, num } from "@/lib/format";
import { waLink } from "@/lib/whatsapp";
import { supplierBalances } from "@/lib/supplier-dues";
import { getSettingsCached } from "@/lib/cache";
import { qtyLabel } from "@/lib/units";

export default async function SupplierLedger({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ page?: string }> }) {
  const id = Number((await params).id);
  const page = pageNumber((await searchParams).page);
  const [sup, entries, payments, bal, shop] = await Promise.all([
    id ? prisma.supplier.findUnique({ where: { id } }) : null,
    prisma.stockEntry.findMany({ where: { supplierId: id }, include: { product: { select: { name: true, unit: true, altUnit: true, altFactor: true } } }, orderBy: { createdAt: "desc" } }),
    prisma.supplierPayment.findMany({ where: { supplierId: id }, orderBy: { createdAt: "desc" } }),
    supplierBalances(),
    getSettingsCached(),
  ]);
  if (!sup) notFound();
  const b = bal.get(sup.id)!;
  const rows = [
    ...entries.map((e) => ({ key: `e${e.id}`, at: e.createdAt, kind: "bought" as const, text: `${e.product.name} × ${qtyLabel(e.quantity, e.product)}`, sub: e.note, amount: e.quantity * Number(e.unitCost), id: e.id })),
    ...payments.map((p) => ({ key: `p${p.id}`, at: p.createdAt, kind: "paid" as const, text: `Paid by ${p.mode}`, sub: [p.note, p.createdBy].filter(Boolean).join(" · ") || null, amount: Number(p.amount), id: p.id })),
  ].sort((x, y) => +y.at - +x.at);
  const shown = rows.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const wa = `Hello ${sup.name},\nAs per our records, the balance payable from ${shop.shopName} is ${money(b.due)}.\nPurchases: ${money(b.purchased + b.opening)} · Paid: ${money(b.paid)}`;

  return (
    <div className="mx-auto max-w-5xl">
      <PageHeader
        title={sup.name}
        subtitle={[sup.phone, sup.gstin && `GSTIN ${sup.gstin}`].filter(Boolean).join(" · ") || "Supplier khata"}
        actions={<>
          <Link href="/suppliers" className="btn-ghost"><ArrowLeft className="h-4 w-4" /> Suppliers</Link>
          {sup.phone && <a href={waLink(sup.phone, wa)} target="_blank" rel="noopener noreferrer" className="btn-ghost"><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
        </>}
      />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="card p-4"><div className="text-xs font-medium uppercase tracking-wide text-ink-2">Purchases</div><div className="tabular mt-1 text-xl font-semibold">{money(b.purchased)}</div><div className="text-xs text-ink-2">{num(entries.length)} stock entries</div></div>
        <div className="card p-4"><div className="text-xs font-medium uppercase tracking-wide text-ink-2">Old balance</div><div className="tabular mt-1 text-xl font-semibold">{money(b.opening)}</div><div className="text-xs text-ink-2">before this app</div></div>
        <div className="card p-4"><div className="text-xs font-medium uppercase tracking-wide text-ink-2">Paid</div><div className="tabular mt-1 text-xl font-semibold text-emerald-700">{money(b.paid)}</div><div className="text-xs text-ink-2">{num(payments.length)} payments</div></div>
        <div className="card p-4"><div className="text-xs font-medium uppercase tracking-wide text-ink-2">Balance to pay</div><div className={`tabular mt-1 text-xl font-semibold ${b.due > 0.009 ? "text-[#b42324]" : "text-emerald-700"}`}>{b.due > 0.009 ? money(b.due) : "Nil"}</div>{b.due < -0.009 && <div className="text-xs text-ink-2">Advance {money(-b.due)}</div>}</div>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
        <div className="card">
          <h2 className="p-4 pb-2 font-semibold">Khata (ledger)</h2>
          <ul className="divide-y divide-black/5 text-sm">
            {shown.map((r) => (
              <li key={r.key} className="flex items-start justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <div className="font-medium">{r.text}</div>
                  <div className="text-xs text-ink-2">{dateTime(r.at)}{r.sub ? ` · ${r.sub}` : ""}</div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className={`tabular font-semibold ${r.kind === "paid" ? "text-emerald-700" : ""}`}>{r.kind === "paid" ? "−" : "+"}{money(r.amount)}</span>
                  {r.kind === "paid" && (
                    <form action={deleteSupplierPayment}>
                      <input type="hidden" name="id" value={r.id} />
                      <ConfirmButton message="Delete this payment? The amount will be added back to the balance." className="text-xs text-red-600 hover:underline">Delete</ConfirmButton>
                    </form>
                  )}
                </div>
              </li>
            ))}
            {!rows.length && (
              <li className="px-4 py-10 text-center text-ink-2">
                <Truck className="mx-auto mb-2 h-6 w-6" />
                No purchases yet. Stock received from this supplier (Stock In or purchase orders) shows here.
              </li>
            )}
          </ul>
          <div className="px-4 pb-3"><Pagination page={page} total={rows.length} /></div>
        </div>
        <div className="card h-fit p-4 lg:sticky lg:top-4">
          <h2 className="mb-1 font-semibold">Pay supplier</h2>
          <p className="mb-3 text-xs text-ink-2">Balance to pay: <b className="tabular text-ink">{money(Math.max(0, b.due))}</b></p>
          <SupplierPaymentForm supplierId={sup.id} due={Math.max(0, b.due)} />
        </div>
      </div>
    </div>
  );
}
