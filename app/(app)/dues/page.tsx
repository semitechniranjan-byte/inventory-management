import Link from "next/link";
import { HandCoins, MessageCircle } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { getSettingsCached } from "@/lib/cache";
import { waLink } from "@/lib/whatsapp";
import { date, money, num } from "@/lib/format";
import CustomerPaymentForm from "@/components/CustomerPaymentForm";
import Pagination, { pageNumber, PER_PAGE } from "@/components/Pagination";

export default async function Dues({ searchParams }: { searchParams: Promise<{ page?: string; q?: string }> }) {
  const sp = await searchParams;
  const page = pageNumber(sp.page);
  const q = sp.q?.trim();
  const [bills, shop] = await Promise.all([
    prisma.$queryRaw<{ id: number; invoiceNo: string; customerName: string | null; customerPhone: string | null; total: number; paid: number; createdAt: Date }[]>`
      SELECT id, "invoiceNo", "customerName", "customerPhone", (total - returned)::float AS total, paid::float AS paid, "createdAt"
      FROM "Sale" WHERE total - returned - paid > 0.009 ORDER BY "createdAt" ASC`,
    getSettingsCached(),
  ]);

  // One row per customer (phone, else name)
  const map = new Map<string, { name: string; phone: string | null; due: number; bills: typeof bills; oldest: Date }>();
  for (const b of bills) {
    const key = b.customerPhone || (b.customerName ?? "").toLowerCase() || `bill-${b.id}`;
    const c = map.get(key) ?? { name: b.customerName ?? "Walk-in customer", phone: b.customerPhone, due: 0, bills: [], oldest: b.createdAt };
    c.due += b.total - b.paid;
    c.bills.push(b);
    map.set(key, c);
  }
  let customers = [...map.values()].sort((a, b) => b.due - a.due);
  if (q) customers = customers.filter((c) => `${c.name} ${c.phone ?? ""}`.toLowerCase().includes(q.toLowerCase()));
  const totalDue = customers.reduce((a, c) => a + c.due, 0);
  const days = (d: Date) => Math.max(0, Math.floor((Date.now() - new Date(d).getTime()) / 86400000));

  return (
    <>
      <PageHeader title="Dues" subtitle="Money customers still have to pay. Receive one payment for all of a customer's bills." />
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3">
        <div className="card p-4"><div className="text-xs font-medium uppercase tracking-wide text-ink-2">Total dues</div><div className="tabular mt-1 text-2xl font-semibold text-[#b42324]">{money(totalDue)}</div></div>
        <div className="card p-4"><div className="text-xs font-medium uppercase tracking-wide text-ink-2">Customers</div><div className="tabular mt-1 text-2xl font-semibold">{num(customers.length)}</div><div className="text-xs text-ink-2">{num(bills.length)} unpaid bills</div></div>
      </div>
      <form className="card mb-4 grid grid-cols-[1fr_auto] items-end gap-3 p-3">
        <div><label className="label">Search</label><input name="q" defaultValue={q} placeholder="Customer name or phone" className="input" /></div>
        <button className="btn-ghost">Search</button>
      </form>

      <div className="space-y-3">
        {customers.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((c) => {
          const msg = [
            `Namaste ${c.name},`,
            `${shop.shopName} – pending amount: *${money(c.due)}*`,
            ...c.bills.map((b) => `• ${b.invoiceNo} (${date(b.createdAt)}): ${money(b.total - b.paid)}`),
            shop.upiId ? `UPI: ${shop.upiId}` : "",
            "Kindly pay at the earliest. Thank you!",
          ].filter(Boolean).join("\n");
          return (
            <div key={c.name + c.phone} className="card p-4">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-sm font-semibold text-red-700">{c.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{c.name}</div>
                      <div className="text-xs text-ink-2">{c.phone ?? "no phone"} · oldest {days(c.oldest)} days</div>
                    </div>
                    <div className="tabular shrink-0 text-right text-lg font-semibold text-[#b42324]">{money(c.due)}</div>
                  </div>
                </div>
              </div>
              <ul className="mt-3 divide-y divide-black/5 rounded-lg border border-black/10 text-sm">
                {c.bills.map((b) => (
                  <li key={b.id}>
                    <Link href={`/sales/${b.id}`} className="flex items-center justify-between gap-2 px-3 py-2 hover:bg-slate-50">
                      <span className="min-w-0 truncate"><span className="font-medium text-brand">{b.invoiceNo}</span> <span className="text-xs text-ink-2">{date(b.createdAt)} · bill {money(b.total)}</span></span>
                      <span className="tabular shrink-0 font-medium">{money(b.total - b.paid)} due</span>
                    </Link>
                  </li>
                ))}
              </ul>
              <div className="mt-3 flex flex-wrap gap-2">
                {c.phone && <a href={waLink(c.phone, msg)} target="_blank" rel="noopener noreferrer" className="btn-ghost flex-1 py-1.5 text-sm"><MessageCircle className="h-4 w-4" /> Send reminder</a>}
              </div>
              <details className="group mt-2">
                <summary className="btn-primary w-full cursor-pointer list-none justify-center py-1.5 text-sm group-open:hidden"><HandCoins className="h-4 w-4" /> Receive payment</summary>
                <CustomerPaymentForm billIds={c.bills.map((b) => b.id)} due={Math.round(c.due * 100) / 100} />
              </details>
            </div>
          );
        })}
        {!customers.length && <div className="card p-10 text-center text-sm text-ink-2">No dues pending. All bills are fully paid.</div>}
      </div>
      {customers.length > PER_PAGE && <div className="card mt-3"><Pagination page={page} total={customers.length} params={{ q }} /></div>}
    </>
  );
}
