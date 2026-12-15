"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { FileUp, Percent, Save } from "lucide-react";
import { changeByPercent, importPrices, savePrices, type PriceState } from "@/app/actions/prices";
import Notice from "@/components/Notice";
import Thumb from "@/components/Thumb";
import { money } from "@/lib/format";

type Row = { id: number; name: string; sku: string; unit: string; category: string; cost: number; sell: number; photo: string | null };
type Cat = { id: number; name: string };

/** Wraps a server action so the page data reloads after it succeeds. */
function useRefreshing(fn: (p: PriceState, f: FormData) => Promise<PriceState>) {
  const router = useRouter();
  return useActionState(async (prev: PriceState, fd: FormData) => {
    const r = await fn(prev, fd);
    if (r?.ok) router.refresh();
    return r;
  }, null);
}

export function PercentForm({ categories }: { categories: Cat[] }) {
  const [state, action, pending] = useRefreshing(changeByPercent);
  return (
    <form action={action} className="card space-y-3 p-4">
      <h2 className="flex items-center gap-2 font-semibold"><Percent className="h-4 w-4 text-brand" /> Change by %</h2>
      <p className="text-xs text-ink-2">E.g. cement rates went up 5%: choose Cement, enter 5. Use a minus sign to lower prices.</p>
      <div><label className="label">Category</label>
        <select name="categoryId" className="input" defaultValue="0"><option value="0">All products</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Change (%)</label><input name="percent" type="number" step="0.1" required className="input" placeholder="e.g. 5 or -3" /></div>
        <div><label className="label">Apply to</label>
          <select name="which" className="input" defaultValue="sell"><option value="sell">Selling price</option><option value="cost">Cost price</option><option value="both">Both</option></select>
        </div>
      </div>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Updating…" : "Apply change"}</button>
    </form>
  );
}

export function ImportForm() {
  const [state, action, pending] = useRefreshing(importPrices);
  return (
    <form action={action} className="card space-y-3 p-4">
      <h2 className="flex items-center gap-2 font-semibold"><FileUp className="h-4 w-4 text-brand" /> Import from Excel</h2>
      <p className="text-xs text-ink-2">
        In Excel, save the sheet as <b>CSV</b>. The first row needs the columns <b>SKU</b>, <b>Cost price</b> and/or <b>Selling price</b>.
        Tip: <a href="/api/export/products" className="text-brand hover:underline">download the stock list</a>, change the prices and upload it back.
      </p>
      <input name="file" type="file" accept=".csv,text/csv" required className="block w-full text-sm file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-sm" />
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
      <button className="btn-ghost w-full" disabled={pending}>{pending ? "Importing…" : "Upload & update prices"}</button>
    </form>
  );
}

export function PriceTable({ rows }: { rows: Row[] }) {
  const [state, action, pending] = useRefreshing(savePrices);
  const [q, setQ] = useState("");
  const [vals, setVals] = useState<Record<number, { cost: string; sell: string }>>({});
  // when saved prices come back from the server, drop the local edits
  const sig = rows.map((r) => `${r.cost}/${r.sell}`).join(",");
  const [seen, setSeen] = useState(sig);
  if (seen !== sig) { setSeen(sig); setVals({}); }
  const shown = rows.filter((r) => `${r.name} ${r.sku} ${r.category}`.toLowerCase().includes(q.toLowerCase()));
  const changed = rows.filter((r) => vals[r.id] && (Number(vals[r.id].cost) !== r.cost || Number(vals[r.id].sell) !== r.sell)).length;
  const v = (r: Row) => vals[r.id] ?? { cost: String(r.cost), sell: String(r.sell) };
  const set = (r: Row, k: "cost" | "sell", x: string) => setVals((m) => ({ ...m, [r.id]: { ...v(r), [k]: x } }));
  return (
    <form action={action} className="card">
      <div className="flex flex-wrap items-center gap-2 border-b border-black/5 p-3">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Filter products…" className="input min-w-40 flex-1" />
        <button className="btn-primary" disabled={pending || !changed}><Save className="h-4 w-4" /> {pending ? "Saving…" : `Save ${changed || ""} change${changed === 1 ? "" : "s"}`}</button>
      </div>
      {(state?.ok || state?.error) && <div className="p-3 pb-0">{state.error ? <Notice tone="error">{state.error}</Notice> : <Notice tone="success">{state.ok}</Notice>}</div>}
      <ul className="divide-y divide-black/5">
        {rows.map((r) => {
          const x = v(r);
          const margin = Number(x.sell) > 0 ? ((Number(x.sell) - Number(x.cost)) / Number(x.sell)) * 100 : 0;
          const dirty = vals[r.id] && (Number(x.cost) !== r.cost || Number(x.sell) !== r.sell);
          return (
            <li key={r.id} className={`grid grid-cols-2 items-center gap-2 p-3 sm:grid-cols-[1fr_130px_130px_70px] ${shown.includes(r) ? "" : "hidden"} ${dirty ? "bg-amber-50/60" : ""}`}>
              <div className="col-span-2 flex min-w-0 items-center gap-3 sm:col-span-1">
                <Thumb src={r.photo} size={36} />
                <div className="min-w-0"><div className="truncate font-medium">{r.name}</div><div className="text-xs text-ink-2">{r.sku} · {r.category} · per {r.unit}</div></div>
              </div>
              <div><label className="text-[11px] text-ink-2">Cost</label><input name={`cost_${r.id}`} type="number" min={0} step="0.01" value={x.cost} onChange={(e) => set(r, "cost", e.target.value)} className="input py-1.5" /></div>
              <div><label className="text-[11px] text-ink-2">Selling price</label><input name={`sell_${r.id}`} type="number" min={0} step="0.01" value={x.sell} onChange={(e) => set(r, "sell", e.target.value)} className="input py-1.5" /></div>
              <div className={`col-span-2 text-right text-xs sm:col-span-1 ${margin < 0 ? "text-[#b42324]" : "text-ink-2"}`}>
                <div className="tabular font-medium">{margin.toFixed(1)}%</div>
                <div className="tabular">{money(Number(x.sell) - Number(x.cost))}</div>
              </div>
            </li>
          );
        })}
      </ul>
    </form>
  );
}
