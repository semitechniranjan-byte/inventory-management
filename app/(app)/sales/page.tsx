import { Download, Eye, Plus, Trash2 } from "lucide-react";
import ConfirmButton from "@/components/ConfirmButton";
import { deleteSale } from "@/app/actions/sales";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { dateTime, money, num } from "@/lib/format";
import { getSession } from "@/lib/session";
import Pagination, { pageNumber, PER_PAGE } from "@/components/Pagination";

const ICON = "inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-2 hover:bg-slate-100 hover:text-ink";


export default async function Sales({ searchParams }: { searchParams: Promise<{ q?: string; from?: string; to?: string; page?: string }> }) {
  const sp = await searchParams;
  const page = pageNumber(sp.page);
  const where = {
    ...(sp.q ? { OR: [{ invoiceNo: { contains: sp.q, mode: "insensitive" as const } }, { customerName: { contains: sp.q, mode: "insensitive" as const } }, { customerPhone: { contains: sp.q } }, { items: { some: { serials: { contains: sp.q, mode: "insensitive" as const } } } }] } : {}),
    ...(sp.from || sp.to
      ? { createdAt: { ...(sp.from ? { gte: new Date(`${sp.from}T00:00:00+05:30`) } : {}), ...(sp.to ? { lte: new Date(`${sp.to}T23:59:59+05:30`) } : {}) } }
      : {}),
  };
  const isAdmin = (await getSession())?.role === "ADMIN";
  const [sales, count, sum] = await Promise.all([
    prisma.sale.findMany({ where, orderBy: { createdAt: "desc" }, take: PER_PAGE, skip: (page - 1) * PER_PAGE, include: { _count: { select: { items: true } } } }),
    prisma.sale.count({ where }),
    prisma.sale.aggregate({ where, _sum: { total: true } }),
  ]);

  return (
    <>
      <PageHeader title="Sales" subtitle={`${num(count)} invoices · ${money(Number(sum._sum.total ?? 0))}`} actions={<>{isAdmin && <a href={`/api/export/sales?${new URLSearchParams({ ...(sp.from ? { from: sp.from } : {}), ...(sp.to ? { to: sp.to } : {}) })}`} className="btn-ghost"><Download className="h-4 w-4" /> Export</a>}<Link href="/sales/new" className="btn-primary"><Plus className="h-4 w-4" /> New sale</Link></>} />
      <form className="card mb-4 flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-48 flex-1"><label className="label">Search</label><input name="q" defaultValue={sp.q} placeholder="Invoice no, customer, phone or serial no." className="input" /></div>
        <div><label className="label">From</label><input type="date" name="from" defaultValue={sp.from} className="input" /></div>
        <div><label className="label">To</label><input type="date" name="to" defaultValue={sp.to} className="input" /></div>
        <button className="btn-ghost">Filter</button>
        {(sp.q || sp.from || sp.to) && <Link href="/sales" className="btn-ghost">Clear</Link>}
      </form>
      <div className="card overflow-x-auto">
        <table className="m-hide-2 m-hide-4 m-hide-5 m-hide-6 w-full md:min-w-[640px]">
          <thead className="border-b border-black/5 bg-slate-50">
            <tr><th className="th">Invoice</th><th className="th">Date</th><th className="th">Customer</th><th className="th">Payment</th><th className="th">By</th><th className="th text-right">Items</th><th className="th text-right">Total</th><th className="th" /></tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {sales.map((s) => (
              <tr key={s.id} className="hover:bg-slate-50">
                <td className="td"><Link href={`/sales/${s.id}`} className="font-medium text-brand hover:underline">{s.invoiceNo}</Link><div className="text-xs text-ink-2 md:hidden">{dateTime(s.createdAt)}</div></td>
                <td className="td text-ink-2">{dateTime(s.createdAt)}</td>
                <td className="td">{s.customerName ?? <span className="text-ink-2">Walk-in</span>}</td>
                <td className="td">{s.paymentMode}</td><td className="td text-xs text-ink-2">{s.createdBy ?? "—"}</td>
                <td className="td tabular text-right">{s._count.items}</td>
                <td className="td tabular text-right font-medium">{money(Number(s.total))}</td>
                <td className="td">
                  <div className="flex justify-end gap-0.5">
                    <Link href={`/sales/${s.id}`} className={`${ICON} hidden sm:inline-flex`} title="View / print" aria-label={`View ${s.invoiceNo}`}><Eye className="h-4 w-4" /></Link>
                    {isAdmin && (
                      <form action={deleteSale}>
                        <input type="hidden" name="id" value={s.id} />
                        <ConfirmButton message={`Cancel bill ${s.invoiceNo}? Its items go back into stock.`} className={`${ICON} hover:bg-red-50 hover:text-red-600`} title="Cancel bill">
                          <Trash2 className="h-4 w-4" />
                        </ConfirmButton>
                      </form>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!sales.length && <p className="p-8 text-center text-sm text-ink-2">No sales found.</p>}
        <Pagination page={page} total={count} params={{ q: sp.q, from: sp.from, to: sp.to }} />
      </div>
    </>
  );
}
