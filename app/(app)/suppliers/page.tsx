import { ChevronDown, ClipboardList, MessageCircle, Trash2 } from "lucide-react";
import ConfirmButton from "@/components/ConfirmButton";
import Link from "next/link";
import SupplierForm from "@/components/SupplierForm";
import { PageHeader } from "@/components/ui";
import { deleteSupplier } from "@/app/actions/suppliers";
import { prisma } from "@/lib/prisma";
import { waLink } from "@/lib/whatsapp";
import { money } from "@/lib/format";

export default async function Suppliers() {
  const [suppliers, purchased] = await Promise.all([
    prisma.supplier.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { products: true, orders: true } } } }),
    prisma.$queryRaw<{ supplier: string; amount: number }[]>`
      SELECT supplier, SUM(quantity * "unitCost")::float AS amount FROM "StockEntry"
      WHERE supplier IS NOT NULL AND "createdAt" >= now() - interval '365 days' GROUP BY supplier`,
  ]);
  const amt = new Map(purchased.map((p) => [p.supplier, p.amount]));
  return (
    <>
      <PageHeader title="Suppliers" subtitle="Who you buy from – used for purchase orders and stock in" actions={<Link href="/purchase-orders" className="btn-ghost"><ClipboardList className="h-4 w-4" /> Purchase orders</Link>} />
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_340px]">
        <div className="grid items-start gap-3 xl:grid-cols-2">
          {suppliers.map((s) => (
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
                  <div><div className="tabular text-sm font-semibold">{money(amt.get(s.name) ?? 0)}</div><div className="text-[11px] text-ink-2">Bought (12 mo)</div></div>
                </div>
                {s.phone && (
                  <a href={waLink(s.phone, `Hello ${s.name},`)} target="_blank" rel="noopener noreferrer" className="btn-ghost mt-3 w-full justify-center py-1.5 text-xs">
                    <MessageCircle className="h-3.5 w-3.5" /> WhatsApp
                  </a>
                )}
              </summary>
              <div className="mt-4 border-t border-black/5 pt-4">
                <SupplierForm supplier={s} compact />
                <form action={deleteSupplier} className="mt-3 border-t border-black/5 pt-3">
                  <input type="hidden" name="id" value={s.id} />
                  <ConfirmButton message={`Delete supplier "${s.name}"? Products and past orders are kept, just without this supplier.`} className="inline-flex items-center gap-1 text-xs text-red-600 hover:underline">
                    <Trash2 className="h-3.5 w-3.5" /> Delete supplier
                  </ConfirmButton>
                </form>
              </div>
            </details>
          ))}
          {!suppliers.length && <div className="card p-8 xl:col-span-2 text-center text-sm text-ink-2">No suppliers yet.</div>}
        </div>
        <div className="lg:sticky lg:top-4"><SupplierForm /></div>
      </div>
    </>
  );
}
