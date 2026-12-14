import Link from "next/link";
import { PageHeader, StatusBadge } from "@/components/ui";
import { getCategoryTree } from "@/lib/categories";
import { getProductInsights, STATUS_META, type StockStatus } from "@/lib/inventory";
import { money, num } from "@/lib/format";
import { getSession } from "@/lib/session";

type SP = { q?: string; cat?: string; status?: string; archived?: string };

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

  return (
    <>
      <PageHeader
        title="Products"
        subtitle={`${list.length} of ${all.length} items`}
        actions={isAdmin ? <><a href="/api/export/products" className="btn-ghost">⬇ Export stock</a><Link href="/products/new" className="btn-primary">＋ Add product</Link></> : undefined}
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
            {cats.map((c) => (
              <optgroup key={c.id} label={c.name}>
                <option value={c.id}>All {c.name}</option>
                {c.children.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </optgroup>
            ))}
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
        <table className="w-full min-w-[820px]">
          <thead className="border-b border-black/5 bg-slate-50">
            <tr>
              <th className="th">Product</th>
              <th className="th">Category</th>
              <th className="th text-right">Price</th>
              <th className="th text-right">In stock</th>
              <th className="th text-right">Sold (30d)</th>
              <th className="th text-right">Days left</th>
              <th className="th">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {list.map((p) => (
              <tr key={p.id} className="hover:bg-slate-50">
                <td className="td">
                  {isAdmin ? <Link href={`/products/${p.id}`} className="font-medium hover:text-brand hover:underline">{p.name}</Link> : <span className="font-medium">{p.name}</span>}
                  <div className="text-xs text-ink-2">{p.sku}{p.brand ? ` · ${p.brand}` : ""}</div>
                </td>
                <td className="td text-xs"><span className="text-ink-2">{p.mainCategoryName} ›</span> {p.categoryName}</td>
                <td className="td tabular text-right">{money(p.sellPrice)}</td>
                <td className="td tabular text-right"><b>{num(p.stock)}</b> <span className="text-xs text-ink-2">{p.unit}</span></td>
                <td className="td tabular text-right">{num(p.soldLast30)}</td>
                <td className="td tabular text-right">{p.stock === 0 ? "0" : p.daysLeft === null ? "—" : Math.round(p.daysLeft)}</td>
                <td className="td"><StatusBadge status={p.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!list.length && <p className="p-8 text-center text-sm text-ink-2">No products match.</p>}
      </div>
    </>
  );
}
