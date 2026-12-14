import { MessageCircle } from "lucide-react";
import { Prisma } from "@prisma/client";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { waLink } from "@/lib/whatsapp";
import { date, money, num } from "@/lib/format";
import Pagination, { pageNumber, PER_PAGE } from "@/components/Pagination";

type Row = { total_count: bigint; key: string; name: string | null; phone: string | null; visits: bigint; spent: number; last: Date; first: Date };

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string; page?: string }> }) {
  const sp = await searchParams;
  const q = `%${(sp.q || "").trim()}%`;
  const page = pageNumber(sp.page);
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT COALESCE("customerPhone", lower("customerName")) AS key,
           MAX("customerName") AS name, MAX("customerPhone") AS phone,
           COUNT(*)::bigint AS visits, SUM(total)::float AS spent,
           MAX("createdAt") AS last, MIN("createdAt") AS first,
           COUNT(*) OVER()::bigint AS total_count
    FROM "Sale"
    WHERE ("customerPhone" IS NOT NULL OR "customerName" IS NOT NULL)
      AND (COALESCE("customerName", '') ILIKE ${q} OR COALESCE("customerPhone", '') ILIKE ${q})
    GROUP BY 1
    ORDER BY ${sp.sort === "recent" ? prismaRecent : prismaSpent}
    LIMIT ${PER_PAGE} OFFSET ${(page - 1) * PER_PAGE}`;
  const total = rows.length ? Number(rows[0].total_count) : 0;
  const sort = sp.sort === "recent" ? "recent" : "spent";
  return (
    <>
      <PageHeader title="Customers" subtitle="Built automatically from bills that have a customer name or phone" />
      <form className="card mb-4 flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-48 flex-1"><label className="label">Search</label><input name="q" defaultValue={sp.q} placeholder="Name or phone" className="input" /></div>
        <div>
          <label className="label">Sort by</label>
          <select name="sort" defaultValue={sort} className="input"><option value="spent">Total spent</option><option value="recent">Most recent</option></select>
        </div>
        <button className="btn-ghost">Apply</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="m-hide-4 m-hide-5 w-full md:min-w-[640px]">
          <thead className="border-b border-black/5 bg-slate-50">
            <tr><th className="th">Customer</th><th className="th text-right">Bills</th><th className="th text-right">Total spent</th><th className="th">Customer since</th><th className="th">Last purchase</th><th className="th" /></tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {rows.map((r) => (
              <tr key={r.key} className="hover:bg-slate-50">
                <td className="td">
                  <Link href={`/sales?q=${encodeURIComponent(r.phone ?? r.name ?? "")}`} className="font-medium hover:underline">{r.name ?? "—"}</Link>
                  <div className="text-xs text-ink-2">{r.phone ?? "no phone"}</div>
                </td>
                <td className="td tabular text-right">{num(Number(r.visits))}</td>
                <td className="td tabular text-right font-medium">{money(r.spent)}</td>
                <td className="td text-ink-2">{date(r.first)}</td>
                <td className="td text-ink-2">{date(r.last)}</td>
                <td className="td">{r.phone && <a href={waLink(r.phone, `Hello ${r.name ?? ""},`)} target="_blank" rel="noopener noreferrer" className="btn-ghost px-2 py-1 text-xs" aria-label="WhatsApp" title="WhatsApp"><MessageCircle className="h-4 w-4" /></a>}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!rows.length && <p className="p-8 text-center text-sm text-ink-2">No customers yet – add a name or phone when billing.</p>}
        <Pagination page={page} total={total} params={{ q: sp.q, sort: sp.sort }} />
      </div>
    </>
  );
}

const prismaRecent = Prisma.raw("last DESC");
const prismaSpent = Prisma.raw("spent DESC");
