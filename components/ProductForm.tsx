"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { ChevronDown } from "lucide-react";
import { saveProduct } from "@/app/actions/products";
import Notice from "@/components/Notice";
import PhotoPicker from "@/components/PhotoPicker";

type Cat = { id: number; name: string; brands: { id: number; name: string }[] };
type P = {
  id: number; name: string; sku: string; brand: string | null; categoryId: number; unit: string;
  costPrice: number; sellPrice: number; stock: number; reorderLevel: number; leadTimeDays: number;
  gstRate: number; hsn: string | null; barcode: string | null; supplierId: number | null;
  photoUrl?: string | null;
  altUnit?: string | null; altFactor?: number | null;
};
type Sup = { id: number; name: string };

const inr = (n: number) => "\u20b9" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

export default function ProductForm({ categories, units, suppliers, product }: { categories: Cat[]; units: string[]; suppliers: Sup[]; product?: P }) {
  const [state, action, pending] = useActionState(saveProduct, null);
  const p = product;
  const [catId, setCatId] = useState(p ? String(p.categoryId) : "");
  const [cost, setCost] = useState(p ? String(p.costPrice) : "");
  const [sell, setSell] = useState(p ? String(p.sellPrice) : "");
  const [gst, setGst] = useState(String(p?.gstRate ?? 18));
  const brands = categories.find((c) => String(c.id) === catId)?.brands ?? [];
  const c = Number(cost) || 0, sp = Number(sell) || 0, g = Number(gst) || 0;
  const taxInPrice = sp - sp / (1 + g / 100);
  const profit = sp - taxInPrice - c;
  const margin = sp > 0 ? (profit / (sp - taxInPrice)) * 100 : 0;

  return (
    <form action={action} className="grid items-start gap-4 lg:grid-cols-3">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="space-y-4 lg:col-span-2">
        <section className="card p-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label" htmlFor="pf-name">Product name *</label>
              <input id="pf-name" name="name" required defaultValue={p?.name} className="input" placeholder="e.g. OPC 53 Grade Cement 50kg" />
            </div>
            <div>
              <label className="label" htmlFor="pf-cat">Category *</label>
              <select id="pf-cat" name="categoryId" required value={catId} onChange={(e) => setCatId(e.target.value)} className="input">
                <option value="" disabled>Select category...</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
              <p className="mt-1 text-xs text-ink-2">Need another? <Link href="/categories" className="text-brand hover:underline">Add a category</Link></p>
            </div>
            <div>
              <label className="label" htmlFor="pf-brand">Brand <span className="font-normal">(optional)</span></label>
              <input id="pf-brand" name="brand" list="pf-brands" defaultValue={p?.brand ?? ""} className="input" autoComplete="off"
                placeholder={brands.length ? "Search or type a brand" : "Type a brand, or leave empty"} />
              <datalist id="pf-brands">{brands.map((b) => <option key={b.id} value={b.name} />)}</datalist>
              <p className="mt-1 text-xs text-ink-2">A new name is added to this category&apos;s brand list.</p>
            </div>
            <div>
              <label className="label" htmlFor="pf-unit">Unit *</label>
              <input id="pf-unit" name="unit" list="pf-units" required defaultValue={p?.unit ?? "Piece"} className="input" autoComplete="off" />
              <datalist id="pf-units">{units.map((u) => <option key={u} value={u} />)}</datalist>
            </div>
            <div>
              <label className="label" htmlFor="pf-min">Minimum stock alert *</label>
              <input id="pf-min" name="reorderLevel" type="number" min="0" required defaultValue={p?.reorderLevel ?? 5} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="pf-cost">Purchase price (₹) *</label>
              <input id="pf-cost" name="costPrice" type="number" step="0.01" min="0" required value={cost} onChange={(e) => setCost(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label" htmlFor="pf-sell">Selling price (₹) *</label>
              <input id="pf-sell" name="sellPrice" type="number" step="0.01" min="0" required value={sell} onChange={(e) => setSell(e.target.value)} className="input" />
            </div>
            {!p && (
              <div>
                <label className="label" htmlFor="pf-stock">Initial stock quantity</label>
                <input id="pf-stock" name="stock" type="number" min="0" defaultValue={0} className="input" />
              </div>
            )}
          </div>
        </section>

        <details className="card group" open={!!(p?.altUnit || p?.barcode)}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 p-4 [&::-webkit-details-marker]:hidden">
            <div>
              <div className="font-semibold">More options</div>
              <div className="text-xs text-ink-2">GST, code, supplier, bigger unit, photo – optional</div>
            </div>
            <ChevronDown className="h-4 w-4 text-ink-2 transition group-open:rotate-180" />
          </summary>
          <div className="grid gap-4 border-t border-black/5 p-5 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="pf-gst">GST rate (included in selling price)</label>
              <select id="pf-gst" name="gstRate" value={gst} onChange={(e) => setGst(e.target.value)} className="input">
                {[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="pf-hsn">HSN code</label>
              <input id="pf-hsn" name="hsn" defaultValue={p?.hsn ?? ""} className="input" placeholder="2523 cement · 7214 TMT · 9403 furniture" />
            </div>
            <div>
              <label className="label" htmlFor="pf-sku">Product code (SKU)</label>
              <input id="pf-sku" name="sku" defaultValue={p?.sku ?? ""} className="input" placeholder="Leave empty – created automatically" />
            </div>
            <div>
              <label className="label" htmlFor="pf-barcode">Barcode</label>
              <input id="pf-barcode" name="barcode" defaultValue={p?.barcode ?? ""} className="input" placeholder="Scan with a barcode gun" />
            </div>
            <div>
              <label className="label" htmlFor="pf-sup">Default supplier</label>
              <select id="pf-sup" name="supplierId" defaultValue={p?.supplierId ?? ""} className="input">
                <option value="">None</option>
                {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
              </select>
            </div>
            <div>
              <label className="label" htmlFor="pf-lead">Supplier delivery time (days)</label>
              <input id="pf-lead" name="leadTimeDays" type="number" min="0" max="365" required defaultValue={p?.leadTimeDays ?? 7} className="input" />
            </div>
            <div className="sm:col-span-2 grid grid-cols-2 gap-3 rounded-lg bg-slate-50 p-3">
              <p className="col-span-2 text-xs text-ink-2">Bigger unit: also sell or receive in e.g. <b>Ton</b> when the unit is <b>Bag</b> (1 Ton = 20 Bag). Stock stays in the unit above.</p>
              <div><label className="label" htmlFor="pf-alt">Bigger unit</label><input id="pf-alt" name="altUnit" list="pf-units" defaultValue={p?.altUnit ?? ""} className="input bg-white" placeholder="e.g. Ton" /></div>
              <div><label className="label" htmlFor="pf-altf">How many units in it</label><input id="pf-altf" name="altFactor" type="number" min={2} defaultValue={p?.altFactor ?? ""} className="input bg-white" placeholder="e.g. 20" /></div>
            </div>
            <div className="sm:col-span-2">
              <div className="label">Photo</div>
              <PhotoPicker current={p?.photoUrl ?? null} />
            </div>
          </div>
        </details>
      </div>

      <section className="card p-5 lg:sticky lg:top-4">
        <h2 className="mb-3 font-semibold">Per unit</h2>
        <dl className="space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-ink-2">Selling price</dt><dd className="tabular">{inr(sp)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-2">GST included ({g}%)</dt><dd className="tabular">{inr(Math.round(taxInPrice * 100) / 100)}</dd></div>
          <div className="flex justify-between"><dt className="text-ink-2">Purchase price</dt><dd className="tabular">{inr(c)}</dd></div>
          <div className="flex justify-between border-t border-black/10 pt-2 font-semibold">
            <dt>Profit</dt>
            <dd className={`tabular ${profit < 0 ? "text-red-600" : "text-emerald-700"}`}>{inr(Math.round(profit * 100) / 100)} <span className="text-xs font-normal">({margin.toFixed(1)}%)</span></dd>
          </div>
        </dl>
        {state?.error && <Notice tone="error" className="mt-3">{state.error}</Notice>}
        <div className="mt-4 flex gap-2">
          <button className="btn-primary flex-1" disabled={pending}>{pending ? "Saving..." : p ? "Save changes" : "Add product"}</button>
          <Link href="/products" className="btn-ghost">Cancel</Link>
        </div>
      </section>
    </form>
  );
}
