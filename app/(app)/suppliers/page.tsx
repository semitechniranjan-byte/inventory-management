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
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-3">
          {suppliers.map((s) => (
            <details key={s.id} className="card group p-4">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3">
                <div className="flex-1">
                  <div className="font-semibold">{s.name}</div>
                  <div className="text-xs text-ink-2">{[s.phone, s.email, s.gstin && `GSTIN ${s.gstin}`].filter(Boolean).join(" · ") || "No contact details"}</div>
                </div>
                <div className="text-right text-xs text-ink-2">
                  <div>{s._count.products} products · {s._count.orders} orders</div>
                  <div>Purchased (12 mo): <span className="tabular text-ink">{money(amt.get(s.name) ?? 0)}</span></div>
                </div>
                {s.phone && <a href={waLink(s.phone, `Hello ${s.name},`)} target="_blank" rel="noopener noreferrer" className="btn-ghost px-2.5 py-1 text-xs"><MessageCircle className="h-3.5 w-3.5" /> WhatsApp</a>}
                <span className="inline-flex items-center gap-1 text-xs text-brand">Edit <ChevronDown className="h-3.5 w-3.5 transition group-open:rotate-180" /></span>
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
          {!suppliers.length && <div className="card p-8 text-center text-sm text-ink-2">No suppliers yet.</div>}
        </div>
        <div><SupplierForm /></div>
      </div>
    </>
  );
}
