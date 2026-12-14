"use client";

import { useActionState, useRef, useEffect } from "react";
import { addStock } from "@/app/actions/stock";
import Notice from "@/components/Notice";

type Prod = { id: number; name: string; sku: string; stock: number; unit: string; costPrice: number };

export default function StockForm({ products, suppliers, selected, suggestedQty }: { products: Prod[]; suppliers: string[]; selected?: number; suggestedQty?: number }) {
  const [state, action, pending] = useActionState(addStock, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="card space-y-3 p-4">
      <h2 className="font-semibold">Receive stock</h2>
      <div>
        <label className="label">Product *</label>
        <select name="productId" required defaultValue={selected ?? ""} className="input">
          <option value="" disabled>Select product…</option>
          {products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.sku}) – {p.stock} {p.unit} now</option>)}
        </select>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Quantity received *</label><input name="quantity" type="number" min={1} required defaultValue={suggestedQty} className="input" /></div>
        <div><label className="label">Cost per unit</label><input name="unitCost" type="number" min={0} step="0.01" placeholder="Same as before" className="input" /></div>
      </div>
      <div><label className="label">Supplier</label><input name="supplier" list="supplier-list" className="input" placeholder="Optional" />
        <datalist id="supplier-list">{suppliers.map((s) => <option key={s} value={s} />)}</datalist></div>
      <div><label className="label">Note / bill no.</label><input name="note" className="input" placeholder="Optional" /></div>
      <label className="flex items-center gap-2 text-sm text-ink-2"><input type="checkbox" name="updateCost" /> Update product cost price to this cost</label>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
      <button className="btn-primary w-full" disabled={pending}>{pending ? "Saving…" : "Add to stock"}</button>
    </form>
  );
}
