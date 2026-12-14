"use client";

import Link from "next/link";
import { useActionState } from "react";
import { saveProduct } from "@/app/actions/products";
import Notice from "@/components/Notice";

type Cat = { id: number; name: string; children: { id: number; name: string }[] };
type P = {
  id: number; name: string; sku: string; brand: string | null; categoryId: number; unit: string;
  costPrice: number; sellPrice: number; stock: number; reorderLevel: number; leadTimeDays: number;
  gstRate: number; hsn: string | null; barcode: string | null; supplierId: number | null;
};
type Sup = { id: number; name: string };

const UNITS = ["pcs", "bag", "kg", "ton", "box", "set", "litre", "metre", "1000 pcs"];

export default function ProductForm({ categories, suppliers, product, suggestedSku }: { categories: Cat[]; suppliers: Sup[]; product?: P; suggestedSku?: string }) {
  const [state, action, pending] = useActionState(saveProduct, null);
  const p = product;
  return (
    <form action={action} className="card max-w-3xl space-y-5 p-5">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label">Product name *</label>
          <input name="name" required defaultValue={p?.name} className="input" placeholder="e.g. OPC 53 Grade Cement 50kg" />
        </div>
        <div>
          <label className="label">Category *</label>
          <select name="categoryId" required defaultValue={p?.categoryId ?? ""} className="input">
            <option value="" disabled>Select category…</option>
            {categories.map((c) => (
              <optgroup key={c.id} label={c.name}>
                {c.children.length === 0 && <option value={c.id}>{c.name}</option>}
                {c.children.map((s) => (
                  <option key={s.id} value={s.id}>{c.name} › {s.name}</option>
                ))}
              </optgroup>
            ))}
          </select>
          <p className="mt-1 text-xs text-ink-2">
            Missing one? <Link href="/categories" className="text-brand underline">Add a category</Link>
          </p>
        </div>
        <div>
          <label className="label">Brand</label>
          <input name="brand" defaultValue={p?.brand ?? ""} className="input" placeholder="e.g. UltraTech, TATA Tiscon, Wakefit" />
        </div>
        <div>
          <label className="label">SKU / Code *</label>
          <input name="sku" required defaultValue={p?.sku ?? suggestedSku} className="input" />
        </div>
        <div>
          <label className="label">Unit</label>
          <select name="unit" defaultValue={p?.unit ?? "pcs"} className="input">
            {Array.from(new Set([...(p ? [p.unit] : []), ...UNITS])).map((u) => <option key={u}>{u}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Barcode (scan or type)</label>
          <input name="barcode" defaultValue={p?.barcode ?? ""} className="input" placeholder="Optional – scan with barcode gun" />
        </div>
        <div>
          <label className="label">HSN code</label>
          <input name="hsn" defaultValue={p?.hsn ?? ""} className="input" placeholder="e.g. 7214 (TMT), 2523 (cement), 9403 (furniture)" />
        </div>
        <div>
          <label className="label">Cost price (purchase) *</label>
          <input name="costPrice" type="number" step="0.01" min="0" required defaultValue={p?.costPrice} className="input" />
        </div>
        <div>
          <label className="label">Selling price *</label>
          <input name="sellPrice" type="number" step="0.01" min="0" required defaultValue={p?.sellPrice} className="input" />
          <p className="mt-1 text-xs text-ink-2">Including GST</p>
        </div>
        <div>
          <label className="label">GST rate</label>
          <select name="gstRate" defaultValue={String(p?.gstRate ?? 18)} className="input">
            {[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
          </select>
        </div>
        <div>
          <label className="label">Default supplier</label>
          <select name="supplierId" defaultValue={p?.supplierId ?? ""} className="input">
            <option value="">— None —</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <p className="mt-1 text-xs text-ink-2">Used when creating purchase orders from alerts</p>
        </div>
      </div>

      <fieldset className="rounded-lg border border-black/10 p-4">
        <legend className="px-1 text-sm font-medium">Stock &amp; re-order alerts</legend>
        <div className="grid gap-4 sm:grid-cols-3">
          {!p && (
            <div>
              <label className="label">Opening stock</label>
              <input name="stock" type="number" min="0" defaultValue={0} className="input" />
            </div>
          )}
          <div>
            <label className="label">Minimum stock (re-order level)</label>
            <input name="reorderLevel" type="number" min="0" required defaultValue={p?.reorderLevel ?? 5} className="input" />
          </div>
          <div>
            <label className="label">Supplier delivery time (days)</label>
            <input name="leadTimeDays" type="number" min="0" max="365" required defaultValue={p?.leadTimeDays ?? 7} className="input" />
          </div>
        </div>
        <p className="mt-2 text-xs text-ink-2">
          You get an alert when stock falls to the minimum level, <b>or</b> earlier if, at the current selling speed, it would run out
          before a new delivery can arrive.
        </p>
      </fieldset>

      {state?.error && <Notice tone="error">{state.error}</Notice>}
      <div className="flex gap-2">
        <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : p ? "Save changes" : "Add product"}</button>
        <Link href="/products" className="btn-ghost">Cancel</Link>
      </div>
    </form>
  );
}
