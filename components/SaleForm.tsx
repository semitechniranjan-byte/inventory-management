"use client";

import { X, ShoppingCart } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createSale } from "@/app/actions/sales";
import { createQuotation, updateQuotation } from "@/app/actions/quotations";
import { updateSaleItems } from "@/app/actions/sales";
import { money } from "@/lib/format";
import Thumb from "@/components/Thumb";

type Prod = { id: number; name: string; sku: string; barcode: string | null; brand: string | null; unit: string; altUnit: string | null; altFactor: number | null; stock: number; sellPrice: number; gstRate: number; category: string; serialTracked: boolean; photo: string | null };
export type Line = { productId: number; quantity: number; unitPrice: number; serials: string; alt: boolean };
export type SaleInitial = { customerName?: string; customerPhone?: string; customerGstin?: string; customerAddress?: string; discount?: number; lines?: Line[]; quoteId?: number; quoteNo?: string; editQuoteId?: number; editSaleId?: number; invoiceNo?: string; validDays?: number; note?: string };

export default function SaleForm({ products, mode = "sale", initial }: { products: Prod[]; mode?: "sale" | "quote" | "edit"; initial?: SaleInitial }) {
  const quote = mode === "quote";
  const editing = mode === "edit";
  const router = useRouter();
  const [q, setQ] = useState("");
  const [lines, setLines] = useState<Line[]>(initial?.lines ?? []);
  const [customerName, setCustomerName] = useState(initial?.customerName ?? "");
  const [customerPhone, setCustomerPhone] = useState(initial?.customerPhone ?? "");
  const [paymentMode, setPaymentMode] = useState("Cash");
  const [discount, setDiscount] = useState(initial?.discount ?? 0);
  const [validDays, setValidDays] = useState(initial?.validDays ?? 15);
  const [note, setNote] = useState(initial?.note ?? "");
  const [customerGstin, setCustomerGstin] = useState(initial?.customerGstin ?? "");
  const [customerAddress, setCustomerAddress] = useState(initial?.customerAddress ?? "");
  const [moreCustomer, setMoreCustomer] = useState(!!(initial?.customerGstin || initial?.customerAddress));
  const [udhaar, setUdhaar] = useState(false);
  const [paidNow, setPaidNow] = useState("");
  const [showSerial, setShowSerial] = useState<Set<number>>(new Set());
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const results = useMemo(() => {
    const s = q.toLowerCase().trim();
    if (!s) return [];
    return products.filter((p) => `${p.name} ${p.sku} ${p.barcode ?? ""} ${p.brand ?? ""} ${p.category}`.toLowerCase().includes(s)).slice(0, 8);
  }, [q, products]);

  const add = (p: Prod) => {
    setLines((ls) => {
      const ex = ls.find((l) => l.productId === p.id);
      if (ex) return ls.map((l) => (l.productId === p.id ? { ...l, quantity: quote ? l.quantity + 1 : Math.min(l.quantity + 1, Math.floor(p.stock / factorOf(p, l.alt))) } : l));
      return [...ls, { productId: p.id, quantity: 1, unitPrice: p.sellPrice, serials: "", alt: false }];
    });
    setQ("");
  };
  const factorOf = (p: Prod, alt: boolean) => (alt && p.altUnit && p.altFactor ? p.altFactor : 1);
  const baseQty = (l: Line) => l.quantity * factorOf(byId.get(l.productId)!, l.alt);
  // Switch a line between the base unit and the bigger unit, converting the price too.
  const setUnit = (l: Line, alt: boolean) => {
    const p = byId.get(l.productId)!;
    if (alt === l.alt || !p.altFactor) return;
    update(l.productId, { alt, unitPrice: Math.round((alt ? l.unitPrice * p.altFactor : l.unitPrice / p.altFactor) * 100) / 100, quantity: 1 });
  };
  const update = (id: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.productId === id ? { ...l, ...patch } : l)));
  const remove = (id: number) => setLines((ls) => ls.filter((l) => l.productId !== id));
  const gross = lines.reduce((a, l) => a + l.quantity * l.unitPrice, 0);
  const disc = Math.min(Math.max(0, discount || 0), gross);
  const total = gross - disc;
  const gst = lines.reduce((a, l) => {
    const p = byId.get(l.productId)!;
    const lt = gross ? l.quantity * l.unitPrice * (1 - disc / gross) : 0;
    return a + (lt - lt / (1 + p.gstRate / 100));
  }, 0);
  const overStock = !quote && lines.some((l) => baseQty(l) > (byId.get(l.productId)?.stock ?? 0));
  const paid = !quote && udhaar ? Math.min(Math.max(0, Number(paidNow) || 0), total) : total;
  const due = Math.round((total - paid) * 100) / 100;
  const needsCustomer = udhaar && due > 0 && !customerName.trim() && !customerPhone.trim();

  const label = quote ? (initial?.editQuoteId ? "Save changes" : "Save quotation") : editing ? "Save changes" : "Complete sale";
  const submit = () => {
    setError(null);
    start(async () => {
      const customer = { customerName, customerPhone, customerGstin, customerAddress };
      if (editing && initial?.editSaleId) {
        const r = await updateSaleItems(initial.editSaleId, { ...customer, discount: disc, items: lines });
        if (r.error) setError(r.error);
        else router.push(`/sales/${initial.editSaleId}?edited=1`);
        return;
      }
      if (quote) {
        const input = { ...customer, discount: disc, items: lines, validDays, note };
        const r = initial?.editQuoteId ? await updateQuotation(initial.editQuoteId, input) : await createQuotation(input);
        if (r.error) setError(r.error);
        else router.push(`/quotations/${r.id}?new=1`);
        return;
      }
      const r = await createSale({ ...customer, paymentMode, discount: disc, items: lines, paidNow: udhaar ? paid : undefined, quoteId: initial?.quoteId });
      if (r.error) setError(r.error);
      else router.push(`/sales/${r.id}?new=1`);
    });
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
      <div className="card p-4">
        <label className="label">Find product (name, SKU, brand, category)</label>
        <div className="relative">
          <input
            autoFocus
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key !== "Enter") return;
              e.preventDefault();
              // barcode scanners type the code and press Enter – match it exactly first
              const code = q.trim().toLowerCase();
              const exact = products.find((p) => p.barcode?.toLowerCase() === code || p.sku.toLowerCase() === code);
              const hit = exact ?? results[0];
              if (hit && (quote || hit.stock > 0)) add(hit);
              else if (hit) setError(`${hit.name} is out of stock`);
            }}
            placeholder="Type or scan barcode… e.g. cement, TMT, sofa"
            className="input"
          />
          {results.length > 0 && (
            <ul className="absolute z-10 mt-1 max-h-80 w-full overflow-auto rounded-lg border border-black/10 bg-white shadow-lg">
              {results.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={!quote && p.stock <= 0}
                    onClick={() => add(p)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50 disabled:opacity-50"
                  >
                    <span className="flex min-w-0 items-center gap-3">
                      <Thumb src={p.photo} size={40} />
                      <span className="min-w-0">
                        <span className="font-medium">{p.name}</span>
                        <span className="block text-xs text-ink-2">{p.category} · {p.sku}</span>
                      </span>
                    </span>
                    <span className="tabular text-right text-xs">
                      {money(p.sellPrice)}
                      <span className={`block ${p.stock <= 0 ? "text-[#b42324]" : "text-ink-2"}`}>{p.stock <= 0 ? "Out of stock" : `${p.stock} ${p.unit} left`}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="m-hide-4 w-full md:min-w-[560px]">
            <thead className="border-y border-black/5 bg-slate-50">
              <tr><th className="th">Item</th><th className="th w-20 md:w-28">Qty</th><th className="th w-28 md:w-36">Unit price</th><th className="th text-right">Amount</th><th className="th w-10" /></tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {lines.map((l) => {
                const p = byId.get(l.productId)!;
                const over = !quote && baseQty(l) > p.stock;
                const unitName = l.alt && p.altUnit ? p.altUnit : p.unit;
                return (
                  <tr key={l.productId}>
                    <td className="td">
                      <div className="flex items-start gap-2.5">
                      <span className="hidden sm:block"><Thumb src={p.photo} size={36} /></span>
                      <div className="min-w-0">
                      <div className="font-medium">{p.name}</div>
                      <div className={`text-xs ${over ? "text-[#b42324]" : "text-ink-2"}`}>{p.stock} {p.unit} available · GST {p.gstRate}%</div>
                      {!p.serialTracked && !showSerial.has(l.productId) && (
                        <button type="button" onClick={() => setShowSerial((s) => new Set(s).add(l.productId))} className="mt-1 text-xs text-brand hover:underline">
                          + Add serial / warranty no.
                        </button>
                      )}
                      {(p.serialTracked || showSerial.has(l.productId)) && (
                        <input
                          value={l.serials}
                          onChange={(e) => update(l.productId, { serials: e.target.value })}
                          placeholder={l.quantity > 1 ? "Serial nos, comma separated (optional)" : "Serial / warranty no. (optional)"}
                          className="input mt-1.5 py-1 text-xs"
                        />
                      )}
                    </div></div>
                    </td>
                    <td className="td">
                      <input type="number" min={1} value={l.quantity} onChange={(e) => update(l.productId, { quantity: Math.max(0, Math.floor(Number(e.target.value))) })} className={`input ${over ? "border-red-400" : ""}`} />
                      {p.altUnit && p.altFactor ? (
                        <select value={l.alt ? "alt" : "base"} onChange={(e) => setUnit(l, e.target.value === "alt")} className="input mt-1 px-1.5 py-1 text-xs" aria-label="Unit">
                          <option value="base">{p.unit}</option>
                          <option value="alt">{p.altUnit}</option>
                        </select>
                      ) : <div className="mt-1 text-[11px] text-ink-2">{p.unit}</div>}
                      {l.alt && <div className="mt-0.5 text-[11px] text-ink-2">= {baseQty(l)} {p.unit}</div>}
                    </td>
                    <td className="td"><input type="number" min={0} step="0.01" value={l.unitPrice} onChange={(e) => update(l.productId, { unitPrice: Number(e.target.value) })} className="input" /><div className="mt-1 text-[11px] text-ink-2">per {unitName}</div></td>
                    <td className="td tabular text-right font-medium">{money(l.quantity * l.unitPrice)}</td>
                    <td className="td"><button type="button" onClick={() => remove(l.productId)} className="text-ink-2 hover:text-red-600" aria-label="Remove"><X className="h-4 w-4" /></button></td>
                  </tr>
                );
              })}
              {!lines.length && (
                <tr>
                  <td colSpan={5} className="td py-14 text-center">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-brand/10 text-brand"><ShoppingCart className="h-6 w-6" /></div>
                    <div className="mt-3 font-medium">No items in this bill yet</div>
                    <div className="mt-1 text-sm text-ink-2">Search by name, SKU or brand above, or scan a barcode.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card h-fit space-y-3 p-4">
        <h2 className="font-semibold">{quote ? (initial?.editQuoteId ? "Edit quotation" : "Quotation") : editing ? `Edit bill ${initial?.invoiceNo ?? ""}` : "Bill"}</h2>
        {editing && <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800">Stock is adjusted for the changes when you save. Payments already received stay as they are.</p>}
        {initial?.quoteNo && <p className="rounded-lg bg-brand/10 px-3 py-2 text-xs text-brand">Billing from quotation {initial.quoteNo}. Check prices and stock, then complete the sale.</p>}
        <div><label className="label">Customer name</label><input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="input" placeholder="Optional" /></div>
        <div><label className="label">Phone</label><input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="input" placeholder="Optional" /></div>
        {moreCustomer ? (
          <div className="space-y-3 rounded-lg border border-black/10 p-3">
            <div><label className="label">Customer GSTIN</label><input value={customerGstin} onChange={(e) => setCustomerGstin(e.target.value.toUpperCase())} maxLength={15} className="input" placeholder="For business customers" /></div>
            <div><label className="label">Address / site</label><input value={customerAddress} onChange={(e) => setCustomerAddress(e.target.value)} className="input" placeholder="Optional" /></div>
          </div>
        ) : (
          <button type="button" onClick={() => setMoreCustomer(true)} className="text-xs font-medium text-brand hover:underline">+ Add customer GSTIN / address</button>
        )}
        {quote ? (
          <div className="grid grid-cols-[110px_1fr] gap-3">
            <div><label className="label">Valid for (days)</label><input type="number" min={1} max={365} value={validDays} onChange={(e) => setValidDays(Math.max(1, Number(e.target.value) || 1))} className="input" /></div>
            <div><label className="label">Note</label><input value={note} onChange={(e) => setNote(e.target.value)} className="input" placeholder="e.g. Delivery extra" /></div>
          </div>
        ) : editing ? null : (<>
        <div>
          <label className="label">Payment</label>
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-slate-100 p-1">
            {[["Full payment", false], ["Part / Credit", true]].map(([label, v]) => (
              <button type="button" key={String(label)} onClick={() => setUdhaar(v as boolean)} className={`rounded-md px-2 py-1.5 text-xs font-medium ${udhaar === v ? "bg-white shadow-sm" : "text-ink-2"}`}>{label as string}</button>
            ))}
          </div>
        </div>
        {udhaar && (
          <div className="rounded-lg border border-amber-200 bg-amber-50/60 p-3">
            <label className="label">Amount received now (₹)</label>
            <input type="number" min={0} max={total} value={paidNow} onChange={(e) => setPaidNow(e.target.value)} className="input bg-white" placeholder="0 = full credit" />
            <div className="mt-2 flex justify-between text-sm"><span className="text-ink-2">Balance due</span><span className="tabular font-semibold text-amber-800">{money(due)}</span></div>
            {needsCustomer && <p className="mt-1 text-xs text-[#b42324]">Enter customer name or phone to give credit.</p>}
          </div>
        )}
        <div>
          <label className="label">Paid by</label>
          <div className="grid grid-cols-3 gap-1">
            {["Cash", "UPI", "Card"].map((m) => (
              <button type="button" key={m} onClick={() => setPaymentMode(m)} className={`rounded-lg border px-2 py-1.5 text-xs ${paymentMode === m ? "border-brand bg-brand/10 font-medium" : "border-black/10"}`}>{m}</button>
            ))}
          </div>
        </div>
        </>)}
        <div>
          <label className="label">Discount on bill (₹)</label>
          <input type="number" min={0} value={discount || ""} onChange={(e) => setDiscount(Number(e.target.value))} className="input" placeholder="0" />
        </div>
        <div className="tabular space-y-1 border-t border-black/10 pt-3 text-sm">
          <div className="flex justify-between text-ink-2"><span>{lines.length} {lines.length === 1 ? "item" : "items"}</span><span>{money(gross)}</span></div>
          {disc > 0 && <div className="flex justify-between text-ink-2"><span>Discount</span><span>−{money(disc)}</span></div>}
          <div className="flex justify-between text-ink-2"><span>Incl. GST</span><span>{money(gst)}</span></div>
          <div className="flex items-baseline justify-between pt-1"><span className="font-medium">Total</span><span className="text-2xl font-semibold">{money(total)}</span></div>
          {udhaar && lines.length > 0 && (
            <>
              <div className="flex justify-between text-ink-2"><span>Received now</span><span>{money(paid)}</span></div>
              <div className="flex justify-between font-semibold text-amber-800"><span>Balance due</span><span>{money(due)}</span></div>
            </>
          )}
        </div>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {overStock && <p className="text-xs text-[#b42324]">Some quantities are more than available stock.</p>}
        <button onClick={submit} disabled={pending || !lines.length || overStock || needsCustomer} className="btn-primary w-full py-2.5">
          {pending ? "Saving…" : label}
        </button>
      </div>
      {/* Phone: total and the save button always in reach while scrolling a long bill */}
      {lines.length > 0 && (
        <>
          <div className="h-16 lg:hidden" aria-hidden />
          <div className="fixed inset-x-0 bottom-[calc(58px+env(safe-area-inset-bottom))] z-20 flex items-center gap-3 border-t border-black/10 bg-white/95 px-4 py-2.5 shadow-[0_-4px_12px_rgba(0,0,0,0.06)] backdrop-blur lg:hidden">
            <div className="min-w-0 flex-1">
              <div className="text-[11px] text-ink-2">{lines.length} {lines.length === 1 ? "item" : "items"}{!quote && udhaar ? ` · due ${money(due)}` : ""}</div>
              <div className="tabular text-lg font-semibold leading-tight">{money(total)}</div>
            </div>
            <button onClick={submit} disabled={pending || overStock || needsCustomer} className="btn-primary px-5 py-2.5">{pending ? "Saving…" : label}</button>
          </div>
        </>
      )}
    </div>
  );
}
