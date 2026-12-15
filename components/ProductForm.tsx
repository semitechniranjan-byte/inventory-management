"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Boxes, Camera, IndianRupee, Package, Truck } from "lucide-react";
import { saveProduct } from "@/app/actions/products";
import Notice from "@/components/Notice";
import PhotoPicker from "@/components/PhotoPicker";

type Cat = { id: number; name: string; children: { id: number; name: string }[] };
type P = {
  id: number; name: string; sku: string; brand: string | null; categoryId: number; unit: string;
  costPrice: number; sellPrice: number; stock: number; reorderLevel: number; leadTimeDays: number;
  gstRate: number; hsn: string | null; barcode: string | null; supplierId: number | null;
  photoUrl?: string | null;
  altUnit?: string | null; altFactor?: number | null;
};
type Sup = { id: number; name: string };

const UNITS = ["pcs", "bag", "kg", "ton", "box", "set", "litre", "metre", "1000 pcs"];

function Section({ icon: Icon, title, hint, children }: { icon: typeof Package; title: string; hint?: string; children: React.ReactNode }) {
  return (
    <section className="card p-5">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand"><Icon className="h-5 w-5" /></span>
        <div>
          <h2 className="font-semibold">{title}</h2>
          {hint && <p className="text-xs text-ink-2">{hint}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

const inr = (n: number) => "\u20b9" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });

export default function ProductForm({ categories, suppliers, product, suggestedSku }: { categories: Cat[]; suppliers: Sup[]; product?: P; suggestedSku?: string }) {
  const [state, action, pending] = useActionState(saveProduct, null);
  const p = product;
  const [cost, setCost] = useState(p ? String(p.costPrice) : "");
  const [sell, setSell] = useState(p ? String(p.sellPrice) : "");
  const [gst, setGst] = useState(String(p?.gstRate ?? 18));
  const c = Number(cost) || 0, sp = Number(sell) || 0, g = Number(gst) || 0;
  const taxInPrice = sp - sp / (1 + g / 100);
  const profit = sp - taxInPrice - c;
  const margin = sp > 0 ? (profit / (sp - taxInPrice)) * 100 : 0;

  return (
    <form action={action} className="grid gap-4 lg:grid-cols-3">
      {p && <input type="hidden" name="id" value={p.id} />}
      <div className="space-y-4 lg:col-span-2">
        <Section icon={Package} title="Product details" hint="Name, category and identification">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label">Product name *</label>
              <input name="name" required defaultValue={p?.name} className="input" placeholder="e.g. OPC 53 Grade Cement 50kg" />
            </div>
            <div>
              <label className="label">Category *</label>
              <select name="categoryId" required defaultValue={p?.categoryId ?? ""} className="input">
                <option value="" disabled>Select category...</option>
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
              <input name="brand" defaultValue={p?.brand ?? ""} className="input" placeholder="e.g. UltraTech, TATA Tiscon" />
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
            <div className="sm:col-span-2 rounded-lg border border-dashed border-black/15 bg-slate-50/60 p-3">
              <div className="text-sm font-medium">Bigger unit <span className="font-normal text-ink-2">(optional)</span></div>
              <p className="mb-2 text-xs text-ink-2">Sell or receive in a bigger unit too, e.g. cement in <b>bag</b> and <b>ton</b> (1 ton = 20 bag). Stock is always kept in the base unit above.</p>
              <div className="grid grid-cols-2 gap-3">
                <div><label className="label">Bigger unit name</label><input name="altUnit" defaultValue={p?.altUnit ?? ""} list="unit-list" className="input bg-white" placeholder="e.g. ton, bundle" /></div>
                <div><label className="label">1 bigger unit = how many base units</label><input name="altFactor" type="number" min={2} defaultValue={p?.altFactor ?? ""} className="input bg-white" placeholder="e.g. 20" /></div>
              </div>
              <datalist id="unit-list">{["ton", "bundle", "box", "set", "dozen", "quintal"].map((u) => <option key={u} value={u} />)}</datalist>
            </div>
            <div>
              <label className="label">Barcode</label>
              <input name="barcode" defaultValue={p?.barcode ?? ""} className="input" placeholder="Optional – scan with barcode gun" />
            </div>
            <div>
              <label className="label">HSN code</label>
              <input name="hsn" defaultValue={p?.hsn ?? ""} className="input" placeholder="7214 TMT · 2523 cement · 9403 furniture" />
            </div>
          </div>
        </Section>

        <Section icon={Camera} title="Photo" hint="Helps staff pick the right item while billing">
          <PhotoPicker current={p?.photoUrl ?? null} />
        </Section>

        <Section icon={IndianRupee} title="Pricing & GST" hint="Selling price is the MRP including GST">
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label">Cost price (purchase) *</label>
              <input name="costPrice" type="number" step="0.01" min="0" required value={cost} onChange={(e) => setCost(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">Selling price *</label>
              <input name="sellPrice" type="number" step="0.01" min="0" required value={sell} onChange={(e) => setSell(e.target.value)} className="input" />
            </div>
            <div>
              <label className="label">GST rate</label>
              <select name="gstRate" value={gst} onChange={(e) => setGst(e.target.value)} className="input">
                {[0, 5, 12, 18, 28].map((r) => <option key={r} value={r}>{r}%</option>)}
              </select>
            </div>
          </div>
        </Section>
      </div>

      <div className="space-y-4">
        <Section icon={Boxes} title="Stock & re-order alert" hint="When should we remind you to order?">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1">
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
          <p className="mt-3 text-xs text-ink-2">
            Alert comes at the minimum level, or earlier if stock would run out before a new delivery arrives.
          </p>
        </Section>

        <Section icon={Truck} title="Supplier">
          <label className="label">Default supplier</label>
          <select name="supplierId" defaultValue={p?.supplierId ?? ""} className="input">
            <option value="">None</option>
            {suppliers.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          <p className="mt-1 text-xs text-ink-2">Used for purchase orders created from alerts</p>
        </Section>

        <section className="card p-5 lg:sticky lg:top-4">
          <h2 className="mb-3 font-semibold">Summary per unit</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-ink-2">Selling price</dt><dd className="tabular">{inr(sp)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">GST included ({g}%)</dt><dd className="tabular">{inr(Math.round(taxInPrice * 100) / 100)}</dd></div>
            <div className="flex justify-between"><dt className="text-ink-2">Cost price</dt><dd className="tabular">{inr(c)}</dd></div>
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
      </div>
    </form>
  );
}
