import Link from "next/link";
import { Eye, FileText, Plus } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { date, money, num } from "@/lib/format";
import { quoteStatus } from "@/lib/quotes";
import Pagination, { pageNumber, PER_PAGE } from "@/components/Pagination";

const TABS = [
  { key: "", label: "All" },
  { key: "OPEN", label: "Open" },
  { key: "CONVERTED", label: "Billed" },
  { key: "CANCELLED", label: "Cancelled" },
];

export default async function Quotations({ searchParams }: { searchParams: Promise<{ q?: string; status?: string; page?: string }> }) {
  const sp = await searchParams;
  const page = pageNumber(sp.page);
  const status = TABS.some((t) => t.key === sp.status) ? sp.status : "";
  const where = {
    ...(status ? { status } : {}),
    ...(sp.q ? { OR: [{ quoteNo: { contains: sp.q, mode: "insensitive" as const } }, { customerName: { contains: sp.q, mode: "insensitive" as const } }, { customerPhone: { contains: sp.q } }] } : {}),
  };
  const [quotes, count, openSum] = await Promise.all([
    prisma.quotation.findMany({ where, orderBy: { createdAt: "desc" }, take: PER_PAGE, skip: (page - 1) * PER_PAGE, include: { _count: { select: { items: true } }, sale: { select: { invoiceNo: true } } } }),
    prisma.quotation.count({ where }),
    prisma.quotation.aggregate({ where: { status: "OPEN" }, _sum: { total: true }, _count: true }),
  ]);
  return (
    <>
      <PageHeader
        title="Quotations"
        subtitle={`${num(openSum._count)} open · ${money(Number(openSum._sum.total ?? 0))} quoted`}
        actions={<Link href="/quotations/new" className="btn-primary"><Plus className="h-4 w-4" /> New quotation</Link>}
      />
      <div className="mb-3 flex gap-1 overflow-x-auto">
        {TABS.map((t) => (
          <Link key={t.key} href={t.key ? `/quotations?status=${t.key}` : "/quotations"} className={`shrink-0 rounded-full px-3 py-1.5 text-sm ${status === t.key ? "bg-[#0b1f3a] text-white" : "bg-white text-ink-2 ring-1 ring-black/10"}`}>{t.label}</Link>
        ))}
      </div>
      <form className="card mb-4 flex gap-2 p-3">
        {status && <input type="hidden" name="status" value={status} />}
        <input name="q" defaultValue={sp.q} placeholder="Quotation no., customer or phone" className="input flex-1" />
        <button className="btn-ghost">Search</button>
      </form>
      <div className="card overflow-x-auto">
        <ul className="divide-y divide-black/5 md:hidden">
          {quotes.map((q) => {
            const st = quoteStatus(q);
            return (
              <li key={q.id}>
                <Link href={`/quotations/${q.id}`} className="block p-4">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium">{q.customerName ?? "Customer"}</span>
                    <span className="tabular shrink-0 font-semibold">{money(Number(q.total))}</span>
                  </div>
                  <div className="mt-1 flex items-center justify-between gap-2 text-xs text-ink-2">
                    <span className="truncate"><span className="font-medium text-brand">{q.quoteNo}</span> · {date(q.createdAt)} · {q._count.items} items</span>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${st.cls}`}>{st.label}</span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
        <table className="hidden w-full md:table">
          <thead className="border-b border-black/5 bg-slate-50">
            <tr><th className="th">Quotation</th><th className="th">Date</th><th className="th">Customer</th><th className="th text-right">Items</th><th className="th text-right">Amount</th><th className="th">Status</th><th className="th w-12" /></tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {quotes.map((q) => {
              const st = quoteStatus(q);
              return (
                <tr key={q.id} className="hover:bg-slate-50">
                  <td className="td"><Link href={`/quotations/${q.id}`} className="font-medium text-brand hover:underline">{q.quoteNo}</Link></td>
                  <td className="td text-sm text-ink-2">{date(q.createdAt)}</td>
                  <td className="td">{q.customerName ?? "—"}<div className="text-xs text-ink-2">{q.customerPhone}</div></td>
                  <td className="td tabular text-right">{q._count.items}</td>
                  <td className="td tabular text-right font-medium">{money(Number(q.total))}</td>
                  <td className="td"><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span>{q.sale && <div className="mt-0.5 text-xs text-ink-2">{q.sale.invoiceNo}</div>}</td>
                  <td className="td"><Link href={`/quotations/${q.id}`} className="inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-2 hover:bg-slate-100 hover:text-ink" title="View"><Eye className="h-4 w-4" /></Link></td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!quotes.length && (
          <div className="p-10 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand"><FileText className="h-6 w-6" /></div>
            <div className="mt-3 font-medium">No quotations yet</div>
            <div className="mt-1 text-sm text-ink-2">Make a quotation when a customer asks for a rate before buying.</div>
          </div>
        )}
      </div>
      <Pagination page={page} total={count} params={{ q: sp.q, status }} />
    </>
  );
}
