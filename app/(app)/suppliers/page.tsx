import { BookOpen, ChevronDown, ClipboardList, MessageCircle, Trash2 } from "lucide-react";
import ConfirmButton from "@/components/ConfirmButton";
import Link from "next/link";
import SupplierForm from "@/components/SupplierForm";
import { PageHeader } from "@/components/ui";
import { deleteSupplier } from "@/app/actions/suppliers";
import { prisma } from "@/lib/prisma";
import { waLink } from "@/lib/whatsapp";
import { money } from "@/lib/format";
import { supplierBalances } from "@/lib/supplier-dues";

export default async function Suppliers() {
  const [suppliers, bal] = await Promise.all([
    prisma.supplier.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { products: true, orders: true } } } }),
    supplierBalances(),
  ]);
  const totalDue = [...bal.values()].reduce((a, b) => a + Math.max(0, b.due), 0);
  const owing = [...bal.values()].filter((b) => b.due > 0.009).length;
  return (
    <>
      <PageHeader title="Suppliers" subtitle="Who you buy from – used for purchase orders and stock in" actions={<Link href="/purchase-orders" className="btn-ghost"><ClipboardList className="h-4 w-4" /> Purchase orders</Link>} />
      <div className="mb-4 grid grid-cols-2 gap-3 md:max-w-xl">
        <div className="card p-4"><div className="text-xs font-medium uppercase tracking-wide text-ink-2">Total to pay</div><div className="tabular mt-1 text-2xl font-semibold text-[#b42324]">{money(totalDue)}</div></div>
        <div className="card p-4"><div className="text-xs font-medium uppercase tracking-wide text-ink-2">Suppliers to pay</div><div className="tabular mt-1 text-2xl font-semibold">{owing}</div><div className="text-xs text-ink-2">of {suppliers.length}</div></div>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_340px]">
        <div className="grid items-start gap-3 xl:grid-cols-2">
          {suppliers.map((s) => { const b = bal.get(s.id); return (
            <details key={s.id} className="card group p-4">
              <summary className="cursor-pointer list-none">
                <div className="flex items-start gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-semibold text-brand">{s.name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>
                  <div className="min-w-0 flex-1">
                    <div className="truncate font-semibold">{s.name}</div>
                    <div className="truncate text-xs text-ink-2">{[s.phone, s.gstin && `GSTIN ${s.gstin}`].filter(Boolean).join(" · ") || "No contact details"}</div>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brand">Edit <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" /></span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-slate-50 p-2.5 text-center">
                  <div><div className="tabular text-sm font-semibold">{s._count.products}</div><div className="text-[11px] text-ink-2">Products</div></div>
                  <div><div className="tabular text-sm font-semibold">{s._count.orders}</div><div className="text-[11px] text-ink-2">Orders</div></div>
                  <div><div className="tabular text-sm font-semibold">{money(b?.bought12m ?? 0)}</div><div className="text-[11px] text-ink-2">Bought (12 mo)</div></div>
                </div>
                <div className="mt-2 flex items-center justify-between rounded-lg border border-black/10 px-3 py-2 text-sm">
                  <span className="text-ink-2">Balance to pay</span>
                  <span className={`tabular font-semibold ${b && b.due > 0.009 ? "text-[#b42324]" : "text-emerald-700"}`}>{b && b.due > 0.009 ? money(b.due) : "Nil"}</span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <Link href={`/suppliers/${s.id}`} className="btn-primary justify-center py-1.5 text-xs"><BookOpen className="h-3.5 w-3.5" /> Ledger / Pay</Link>
                  {s.phone ? (
                    <a href={waLink(s.phone, `Hello ${s.name},`)} target="_blank" rel="noopener noreferrer" className="btn-ghost justify-center py-1.5 text-xs">
                      <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                    </a>
                  ) : <span />}
                </div>
              </summary>
              <div className="mt-4 border-t border-black/5 pt-4">
                <SupplierForm supplier={{ id: s.id, name: s.name, phone: s.phone, email: s.email, address: s.address, gstin: s.gstin, openingBalance: Number(s.openingBalance) }} compact />
                <form action={deleteSupplier} className="mt-3 border-t border-black/5 pt-3">
                  <input type="hidden" name="id" value={s.id} />
                  <ConfirmButton message={`Delete supplier "${s.name}"? Products and past orders are kept, just without this supplier.`} className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline">
                    <Trash2 className="h-3.5 w-3.5" /> Delete supplier
                  </ConfirmButton>
                </form>
              </div>
            </details>
          ); })}
          {!suppliers.length && <div className="card p-8 xl:col-span-2 text-center text-sm text-ink-2">No suppliers yet.</div>}
        </div>
        <div className="lg:sticky lg:top-4"><SupplierForm /></div>
      </div>
    </>
  );
}
