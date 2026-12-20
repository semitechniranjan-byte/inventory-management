import { Download, Pencil, Plus, Trash2, Truck, IndianRupee } from "lucide-react";
import Thumb from "@/components/Thumb";
import ConfirmButton from "@/components/ConfirmButton";
import { deleteProduct } from "@/app/actions/products";

import Link from "next/link";
import { PageHeader, StatusBadge } from "@/components/ui";
import { getCategoryTree } from "@/lib/categories";
import { getProductInsights, STATUS_META, type StockStatus } from "@/lib/inventory";
import { money, num } from "@/lib/format";
import { getSession } from "@/lib/session";
import Pagination, { pageNumber, PER_PAGE } from "@/components/Pagination";

const ICON = "inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-2 hover:bg-slate-100 hover:text-ink";

type SP = { q?: string; cat?: string; status?: string; archived?: string; page?: string };

export default async function Products({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const showArchived = sp.archived === "1";
  const [all, cats, session] = await Promise.all([getProductInsights({ includeInactive: showArchived }), getCategoryTree(), getSession()]);
  const isAdmin = session?.role === "ADMIN";

  const q = (sp.q || "").toLowerCase().trim();
  const catId = Number(sp.cat || 0);
  const catIds = new Set<number>();
  if (catId) {
    catIds.add(catId);
    cats.find((c) => c.id === catId)?.children.forEach((s) => catIds.add(s.id));
  }
  const list = all.filter(
    (p) =>
      (!q || `${p.name} ${p.sku} ${p.brand ?? ""}`.toLowerCase().includes(q)) &&
      (!catId || catIds.has(p.categoryId)) &&
      (!sp.status || p.status === sp.status),
  );
  const page = pageNumber(sp.page);
  const rows = list.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={`${list.length} of ${all.length} items`}
        actions={isAdmin ? <><Link href="/products/prices" className="btn-ghost"><IndianRupee className="h-4 w-4" /> Update prices</Link><a href="/api/export/products" className="btn-ghost"><Download className="h-4 w-4" /> Export stock</a><Link href="/products/new" className="btn-primary"><Plus className="h-4 w-4" /> Add product</Link></> : undefined}
      />
      <form className="card mb-4 flex flex-wrap items-end gap-3 p-3">
        <div className="min-w-48 flex-1">
          <label className="label">Search</label>
          <input name="q" defaultValue={sp.q} placeholder="Name, SKU or brand" className="input" />
        </div>
        <div>
          <label className="label">Category</label>
          <select name="cat" defaultValue={sp.cat ?? ""} className="input">
            <option value="">All categories</option>
            {cats.map((c) => c.children.length ? (
              <optgroup key={c.id} label={c.name}>
                <option value={c.id}>All {c.name}</option>
                {c.children.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </optgroup>
            ) : <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Stock status</label>
          <select name="status" defaultValue={sp.status ?? ""} className="input">
            <option value="">Any</option>
            {(Object.keys(STATUS_META) as StockStatus[]).map((s) => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
          </select>
        </div>
        <label className="flex items-center gap-2 pb-2 text-sm text-ink-2">
          <input type="checkbox" name="archived" value="1" defaultChecked={showArchived} /> Include archived
        </label>
        <button className="btn-ghost">Filter</button>
      </form>

      <div className="card overflow-x-auto">
        <ul className="divide-y divide-black/5 md:hidden">
          {rows.map((p) => (
            <li key={p.id} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <Thumb src={p.photo} size={48} alt={p.name} />
                <div className="min-w-0 flex-1">
                  {isAdmin ? <Link href={`/products/${p.id}`} className="font-medium leading-snug hover:underline">{p.name}</Link> : <span className="font-medium leading-snug">{p.name}</span>}
                  <div className="mt-0.5 text-xs text-ink-2">{p.categoryLabel}{p.brand ? ` · ${p.brand}` : ""}</div>
                </div>
                <StatusBadge status={p.status} />
              </div>
              <div className="mt-3 flex items-center justify-between gap-3">
                <div className="flex gap-5 text-sm">
                  <div><div className="text-[11px] uppercase tracking-wide text-ink-2">Stock</div><div className="tabular font-semibold">{num(p.stock)} <span className="text-xs font-normal text-ink-2">{p.unit}</span></div></div>
                  <div><div className="text-[11px] uppercase tracking-wide text-ink-2">Price</div><div className="tabular font-semibold">{money(p.sellPrice)}</div></div>
                </div>
                {isAdmin && (
                  <div className="flex gap-0.5">
                    <Link href={`/stock?product=${p.id}`} className={ICON} title="Add stock" aria-label={`Add stock to ${p.name}`}><Truck className="h-4 w-4" /></Link>
                    <Link href={`/products/${p.id}`} className={ICON} title="Edit" aria-label={`Edit ${p.name}`}><Pencil className="h-4 w-4" /></Link>
                    <form action={deleteProduct}>
                      <input type="hidden" name="id" value={p.id} />
                      <ConfirmButton message={`Delete "${p.name}"? If it has sales it will be archived instead, so your reports stay correct.`} className={`${ICON} hover:bg-red-50 hover:text-red-600`} title="Delete">
                        <Trash2 className="h-4 w-4" />
                      </ConfirmButton>
                    </form>
                  </div>
                )}
              </div>
            </li>
          ))}
        </ul>
        <table className="hidden w-full md:table md:min-w-[820px]">
          <thead className="border-b border-black/5 bg-slate-50">
            <tr>
              <th className="th">Product</th>
              <th className="th">Category</th>
              <th className="th text-right">Price</th>
              <th className="th text-right">In stock</th>
              <th className="th text-right">Sold (30d)</th>
              <th className="th text-right">Days left</th>
              <th className="th">Status</th>
              {isAdmin && <th className="th text-right"><span className="hidden md:inline">Actions</span></th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {rows.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="td">
                  <div className="flex items-center gap-3">
                    <Thumb src={p.photo} size={40} alt={p.name} />
                    <div className="min-w-0">
                      {isAdmin ? <Link href={`/products/${p.id}`} className="font-medium hover:text-brand hover:underline">{p.name}</Link> : <span className="font-medium">{p.name}</span>}
                      <div className="text-xs text-ink-2">{p.sku}{p.brand ? ` · ${p.brand}` : ""}</div>
                    </div>
                  </div>
                </td>
                <td className="td text-xs">{p.categoryLabel}{p.brand ? <div className="text-ink-2">{p.brand}</div> : null}</td>
                <td className="td tabular text-right">{money(p.sellPrice)}</td>
                <td className="td tabular text-right"><b>{num(p.stock)}</b> <span className="text-xs text-ink-2">{p.unit}</span></td>
                <td className="td tabular text-right">{num(p.soldLast30)}</td>
                <td className="td tabular text-right">{p.stock === 0 ? "0" : p.daysLeft === null ? "—" : Math.round(p.daysLeft)}</td>
                <td className="td"><StatusBadge status={p.status} /></td>
                {isAdmin && (
                  <td className="td">
                    <div className="flex justify-end gap-0.5">
                      <Link href={`/stock?product=${p.id}`} className={`${ICON} hidden sm:inline-flex`} title="Add stock" aria-label={`Add stock to ${p.name}`}><Truck className="h-4 w-4" /></Link>
                      <Link href={`/products/${p.id}`} className={ICON} title="Edit" aria-label={`Edit ${p.name}`}><Pencil className="h-4 w-4" /></Link>
                      <form action={deleteProduct}>
                        <input type="hidden" name="id" value={p.id} />
                        <ConfirmButton
                          message={`Delete "${p.name}"? If it has sales it will be archived instead, so your reports stay correct.`}
                          className={`${ICON} hover:bg-red-50 hover:text-red-600`}
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </ConfirmButton>
                      </form>
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="p-8 text-center text-sm text-ink-2">No products match.</p>}
        <Pagination page={page} total={list.length} params={sp} />
      </div>
    </>
  );
}
