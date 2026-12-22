import { MessageCircle, Trash2 } from "lucide-react";
import { removeCustomer } from "@/app/actions/customers";
import ConfirmButton from "@/components/ConfirmButton";
import { getSession } from "@/lib/session";
import { Prisma } from "@prisma/client";
import Link from "next/link";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { waLink } from "@/lib/whatsapp";
import { date, money, num } from "@/lib/format";
import Pagination, { pageNumber, PER_PAGE } from "@/components/Pagination";

type Row = { total_count: bigint; key: string; name: string | null; phone: string | null; visits: bigint; spent: number; last: Date | null; first: Date };

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string; sort?: string; page?: string }> }) {
  const sp = await searchParams;
  const q = `%${(sp.q || "").trim()}%`;
  const page = pageNumber(sp.page);
  // Everyone on bills, plus saved customers (kept when transactions are reset) with no bills yet.
  const rows = await prisma.$queryRaw<Row[]>`
    WITH billed AS (
      SELECT COALESCE("customerPhone", lower("customerName")) AS key,
             MAX("customerName") AS name, MAX("customerPhone") AS phone,
             COUNT(*)::bigint AS visits, SUM(total - returned)::float AS spent,
             MAX("createdAt") AS last, MIN("createdAt") AS first
      FROM "Sale"
      WHERE "customerPhone" IS NOT NULL OR "customerName" IS NOT NULL
      GROUP BY 1
    ), hidden AS (
      SELECT COALESCE(phone, lower(name)) AS key, MAX("hiddenAt") AS at FROM "Customer" WHERE "hiddenAt" IS NOT NULL GROUP BY 1
    ), saved AS (
      SELECT DISTINCT ON (COALESCE(phone, lower(name))) COALESCE(phone, lower(name)) AS key, name, phone,
             0::bigint AS visits, 0::float AS spent, NULL::timestamp AS last, "createdAt" AS first
      FROM "Customer" WHERE "hiddenAt" IS NULL
      ORDER BY COALESCE(phone, lower(name)), "createdAt"
    ), everyone AS (
      -- a removed customer shows again only after a newer bill
      SELECT b.* FROM billed b LEFT JOIN hidden h ON h.key = b.key WHERE h.at IS NULL OR b.last > h.at
      UNION ALL
      SELECT * FROM saved WHERE key NOT IN (SELECT key FROM billed)
    )
    SELECT *, COUNT(*) OVER()::bigint AS total_count
    FROM everyone
    WHERE COALESCE(name, '') ILIKE ${q} OR COALESCE(phone, '') ILIKE ${q}
    ORDER BY ${sp.sort === "recent" ? prismaRecent : prismaSpent}
    LIMIT ${PER_PAGE} OFFSET ${(page - 1) * PER_PAGE}`;
  const isAdmin = (await getSession())?.role === "ADMIN";
  const del = (r: Row) => isAdmin && (
    <form action={removeCustomer} className="shrink-0">
      <input type="hidden" name="name" value={r.name ?? ""} />
      <input type="hidden" name="phone" value={r.phone ?? ""} />
      <ConfirmButton
        message={Number(r.visits) > 0 ? `Remove ${r.name ?? r.phone} from the list? Their ${num(Number(r.visits))} old bill(s) stay; they come back if they buy again.` : `Delete ${r.name ?? r.phone}?`}
        className="btn-ghost px-2 py-1.5 text-ink-2 hover:bg-red-50 hover:text-red-600" title="Remove customer"
      >
        <Trash2 className="h-4 w-4" />
      </ConfirmButton>
    </form>
  );
  const total = rows.length ? Number(rows[0].total_count) : 0;
  const sort = sp.sort === "recent" ? "recent" : "spent";
  return (
    <>
      <PageHeader title="Customers" subtitle="Everyone with a name or phone on a bill – kept even after a data reset" />
      <form className="card mb-4 grid grid-cols-[1fr_auto] items-end gap-3 p-3 md:flex md:flex-wrap">
        <div className="col-span-2 md:min-w-48 md:flex-1"><label className="label">Search</label><input name="q" defaultValue={sp.q} placeholder="Name or phone" className="input" /></div>
        <div>
          <label className="label">Sort by</label>
          <select name="sort" defaultValue={sort} className="input"><option value="spent">Total spent</option><option value="recent">Most recent</option></select>
        </div>
        <button className="btn-ghost">Apply</button>
      </form>
      <div className="card overflow-x-auto">
        <ul className="divide-y divide-black/5 md:hidden">
          {rows.map((r) => (
            <li key={r.key} className="flex items-center gap-3 p-4">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand/10 text-sm font-semibold text-brand">{(r.name ?? "?").split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()}</span>
              <Link href={`/sales?q=${encodeURIComponent(r.phone ?? r.name ?? "")}`} className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-medium">{r.name ?? "—"}</span>
                  <span className="tabular shrink-0 font-semibold">{money(r.spent)}</span>
                </div>
                <div className="mt-0.5 flex justify-between gap-2 text-xs text-ink-2">
                  <span className="truncate">{r.phone ?? "no phone"}</span>
                  <span className="shrink-0">{r.last ? <>{num(Number(r.visits))} bills · last {date(r.last)}</> : "no bills yet"}</span>
                </div>
              </Link>
              {r.phone && <a href={waLink(r.phone, `Hello ${r.name ?? ""},`)} target="_blank" rel="noopener noreferrer" className="btn-ghost shrink-0 px-2 py-1.5" aria-label="WhatsApp" title="WhatsApp"><MessageCircle className="h-4 w-4" /></a>}
              {del(r)}
            </li>
          ))}
        </ul>
        <table className="hidden w-full md:table md:min-w-[640px]">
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
                <td className="td text-ink-2">{r.last ? date(r.last) : "—"}</td>
                <td className="td"><div className="flex justify-end gap-1.5">{r.phone && <a href={waLink(r.phone, `Hello ${r.name ?? ""},`)} target="_blank" rel="noopener noreferrer" className="btn-ghost px-2 py-1.5" aria-label="WhatsApp" title="WhatsApp"><MessageCircle className="h-4 w-4" /></a>}{del(r)}</div></td>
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

const prismaRecent = Prisma.raw("last DESC NULLS LAST, name");
const prismaSpent = Prisma.raw("spent DESC");
