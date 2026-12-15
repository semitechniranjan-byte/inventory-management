"use client";

import { useActionState, useRef, useState } from "react";
import { addStock } from "@/app/actions/stock";
import Notice from "@/components/Notice";

type Prod = { id: number; name: string; sku: string; stock: number; unit: string; costPrice: number; altUnit: string | null; altFactor: number | null };

export default function StockForm({ products, suppliers, selected, suggestedQty }: { products: Prod[]; suppliers: string[]; selected?: number; suggestedQty?: number }) {
  const ref = useRef<HTMLFormElement>(null);
  const [productId, setProductId] = useState<number | "">(selected ?? "");
  const [uom, setUom] = useState<"base" | "alt">("base");
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof addStock>>, fd: FormData) => {
    const r = await addStock(prev, fd);
    if (r?.ok) { ref.current?.reset(); setUom("base"); }
    return r;
  }, null);
  const p = products.find((x) => x.id === productId);
  const alt = p?.altUnit && p.altFactor ? p : null;
  const unitName = uom === "alt" && alt ? alt.altUnit! : p?.unit ?? "unit";
  return (
    <form ref={ref} action={action} className="card space-y-3 p-4">
      <h2 className="font-semibold">Receive stock</h2>
      <div>
        <label className="label">Product *</label>
        <select name="productId" required value={productId} onChange={(e) => { setProductId(Number(e.target.value)); setUom("base"); }} className="input">
          <option value="" disabled>Select product…</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku}) – {p.stock} {p.unit} now</option>)}
        </select>
      </div>
      {alt && (
        <div>
          <label className="label">Unit</label>
          <input type="hidden" name="uom" value={uom} />
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            <button type="button" onClick={() => setUom("base")} className={`rounded-md px-2 py-1.5 text-xs font-medium ${uom === "base" ? "bg-white shadow-sm" : "text-ink-2"}`}>{alt.unit}</button>
            <button type="button" onClick={() => setUom("alt")} className={`rounded-md px-2 py-1.5 text-xs font-medium ${uom === "alt" ? "bg-white shadow-sm" : "text-ink-2"}`}>{alt.altUnit} (= {alt.altFactor} {alt.unit})</button>
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Quantity ({unitName}) *</label><input name="quantity" type="number" min={1} required defaultValue={suggestedQty} className="input" /></div>
        <div><label className="label">Cost per {unitName}</label><input name="unitCost" type="number" min={0} step="0.01" placeholder="Same as before" className="input" /></div>
      </div>
      <div><label className="label">Supplier</label><input name="supplier" list="supplier-list" className="input" placeholder="Optional" />
        <datalist id="supplier-list">{suppliers.map((s) => <option key={s} value={s} />)}</datalist></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Paid to supplier now (₹)</label><input name="paidNow" type="number" min={0} step="0.01" className="input" placeholder="0 = pay later" /></div>
        <div><label className="label">Paid by</label><select name="payMode" className="input"><option>Cash</option><option>UPI</option><option>Bank</option><option>Cheque</option></select></div>
      </div>
      <div><label className="label">Note / bill no.</label><input name="note" className="input" placeholder="Optional" /></div>
      <label className="flex items-center gap-2 text-sm text-ink-2"><input type="checkbox" name="updateCost" /> Update product cost price to this cost</label>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Saving…" : "Add to stock"}</button>
    </form>
  );
}
