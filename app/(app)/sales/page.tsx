import { Download, Eye, Plus, Trash2 } from "lucide-react";
import ConfirmButton from "@/components/ConfirmButton";
import { deleteSale } from "@/app/actions/sales";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { Prisma } from "@prisma/client";
import { dateTime, money, num } from "@/lib/format";
import { getSession } from "@/lib/session";
import Pagination, { pageNumber, PER_PAGE } from "@/components/Pagination";

const ICON = "inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-2 hover:bg-slate-100 hover:text-ink";


export default async function Sales({ searchParams }: { searchParams: Promise<{ q?: string; from?: string; to?: string; page?: string; status?: string; by?: string }> }) {
  const sp = await searchParams;
  const page = pageNumber(sp.page);
  const status = ["unpaid", "partly", "paid"].includes(sp.status ?? "") ? sp.status! : "";
  // payment status compares columns, so find those bill ids first
  const statusIds = status
    ? (await prisma.$queryRaw<{ id: number }[]>`
        SELECT id FROM "Sale" WHERE ${
          status === "paid" ? Prisma.sql`total - returned - paid <= 0.009`
          : status === "unpaid" ? Prisma.sql`total - returned - paid > 0.009 AND paid <= 0.009`
          : Prisma.sql`total - returned - paid > 0.009 AND paid > 0.009`}`).map((r) => r.id)
    : null;
  const where = {
    ...(statusIds ? { id: { in: statusIds } } : {}),
    ...(sp.by ? { createdBy: sp.by } : {}),
    ...(sp.q ? { OR: [{ invoiceNo: { contains: sp.q, mode: "insensitive" as const } }, { customerName: { contains: sp.q, mode: "insensitive" as const } }, { customerPhone: { contains: sp.q } }, { items: { some: { serials: { contains: sp.q, mode: "insensitive" as const } } } }] } : {}),
    ...(sp.from || sp.to
      ? { createdAt: { ...(sp.from ? { gte: new Date(`${sp.from}T00:00:00+05:30`) } : {}), ...(sp.to ? { lte: new Date(`${sp.to}T23:59:59+05:30`) } : {}) } }
      : {}),
  };
  const isAdmin = (await getSession())?.role === "ADMIN";
  const staff = (await prisma.sale.findMany({ distinct: ["createdBy"], select: { createdBy: true }, where: { createdBy: { not: null } } })).map((x) => x.createdBy!).sort();
  const [sales, count, sum] = await Promise.all([
    prisma.sale.findMany({ where, orderBy: { createdAt: "desc" }, take: PER_PAGE, skip: (page - 1) * PER_PAGE, include: { _count: { select: { items: true } } } }),
    prisma.sale.count({ where }),
    prisma.sale.aggregate({ where, _sum: { total: true } }),
  ]);

  return (
    <>
      <PageHeader title="Sales" subtitle={`${num(count)} invoices · ${money(Number(sum._sum.total ?? 0))}`} actions={<>{isAdmin && <a href={`/api/export/sales?${new URLSearchParams({ ...(sp.from ? { from: sp.from } : {}), ...(sp.to ? { to: sp.to } : {}) })}`} className="btn-ghost"><Download className="h-4 w-4" /> Export</a>}<Link href="/sales/new" className="btn-primary"><Plus className="h-4 w-4" /> New sale</Link></>} />
      <form className="card mb-4 grid grid-cols-2 items-end gap-3 p-3 md:flex md:flex-wrap">
        <div className="col-span-2 md:min-w-48 md:flex-1"><label className="label">Search</label><input name="q" defaultValue={sp.q} placeholder="Invoice, customer or phone" className="input" /></div>
        <div><label className="label">From</label><input type="date" name="from" defaultValue={sp.from} className="input w-full" /></div>
        <div><label className="label">To</label><input type="date" name="to" defaultValue={sp.to} className="input w-full" /></div>
        <div><label className="label">Payment</label>
          <select name="status" defaultValue={status} className="input w-full">
            <option value="">All bills</option><option value="unpaid">Unpaid</option><option value="partly">Partly paid</option><option value="paid">Fully paid</option>
          </select>
        </div>
        <div><label className="label">Billed by</label>
          <select name="by" defaultValue={sp.by ?? ""} className="input w-full">
            <option value="">Everyone</option>{staff.map((n) => <option key={n}>{n}</option>)}
          </select>
        </div>
        <button className="btn-ghost">Filter</button>
        {(sp.q || sp.from || sp.to || status || sp.by) && <Link href="/sales" className="btn-ghost">Clear</Link>}
      </form>
      <div className="card overflow-x-auto">
        <ul className="divide-y divide-black/5 md:hidden">
          {sales.map((s) => (
            <li key={s.id} className="flex items-center gap-3 p-4">
              <Link href={`/sales/${s.id}`} className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{s.customerName ?? "Walk-in customer"}</span>
                  <span className="tabular shrink-0 text-right font-semibold">{money(Number(s.total))}</span>
                </div>
                {Number(s.total) - Number(s.returned) - Number(s.paid) > 0.009 && <div className="mt-1 text-right text-xs font-medium text-[#b42324]">{money(Number(s.total) - Number(s.returned) - Number(s.paid))} due</div>}
                <div className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-2">
                  <span className="truncate"><span className="font-medium text-brand">{s.invoiceNo}</span> · {dateTime(s.createdAt)}</span>
                  <span className="shrink-0 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] text-ink">{s.paymentMode}</span>
                </div>
              </Link>
              {isAdmin && (
                <form action={deleteSale}>
                  <input type="hidden" name="id" value={s.id} />
                  <ConfirmButton message={`Cancel bill ${s.invoiceNo}? Its items go back into stock.`} className={`${ICON} hover:bg-red-50 hover:text-red-600`} title="Cancel bill">
                    <Trash2 className="h-4 w-4" />
                  </ConfirmButton>
                </form>
              )}
            </li>
          ))}
        </ul>
        <table className="hidden w-full md:table md:min-w-[640px]">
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
                <td className="td tabular text-right font-medium">
                  {money(Number(s.total))}
                  {Number(s.total) - Number(s.returned) - Number(s.paid) > 0.009 && <div className="text-xs font-medium text-[#b42324]">{money(Number(s.total) - Number(s.returned) - Number(s.paid))} due</div>}
                </td>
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
        <Pagination page={page} total={count} params={{ q: sp.q, from: sp.from, to: sp.to, status, by: sp.by }} />
      </div>
    </>
  );
}
