"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { createSale } from "@/app/actions/sales";
import { money } from "@/lib/format";

type Prod = { id: number; name: string; sku: string; brand: string | null; unit: string; stock: number; sellPrice: number; category: string };
type Line = { productId: number; quantity: number; unitPrice: number };

export default function SaleForm({ products }: { products: Prod[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [lines, setLines] = useState<Line[]>([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [paymentMode, setPaymentMode] = useState("Cash");
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const byId = useMemo(() => new Map(products.map((p) => [p.id, p])), [products]);

  const results = useMemo(() => {
    const s = q.toLowerCase().trim();
    if (!s) return [];
    return products.filter((p) => `${p.name} ${p.sku} ${p.brand ?? ""} ${p.category}`.toLowerCase().includes(s)).slice(0, 8);
  }, [q, products]);

  const add = (p: Prod) => {
    setLines((ls) => {
      const ex = ls.find((l) => l.productId === p.id);
      if (ex) return ls.map((l) => (l.productId === p.id ? { ...l, quantity: Math.min(l.quantity + 1, p.stock) } : l));
      return [...ls, { productId: p.id, quantity: 1, unitPrice: p.sellPrice }];
    });
    setQ("");
  };
  const update = (id: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.productId === id ? { ...l, ...patch } : l)));
  const remove = (id: number) => setLines((ls) => ls.filter((l) => l.productId !== id));
  const total = lines.reduce((a, l) => a + l.quantity * l.unitPrice, 0);
  const overStock = lines.some((l) => l.quantity > (byId.get(l.productId)?.stock ?? 0));

  const submit = () => {
    setError(null);
    start(async () => {
      const r = await createSale({ customerName, customerPhone, paymentMode, items: lines });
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
              if (e.key === "Enter" && results[0] && results[0].stock > 0) { e.preventDefault(); add(results[0]); }
            }}
            placeholder="Start typing… e.g. iphone, cement, sofa"
            className="input"
          />
          {results.length > 0 && (
            <ul className="absolute z-10 mt-1 max-h-80 w-full overflow-auto rounded-lg border border-black/10 bg-white shadow-lg">
              {results.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    disabled={p.stock <= 0}
                    onClick={() => add(p)}
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50 disabled:opacity-50"
                  >
                    <span>
                      <span className="font-medium">{p.name}</span>
                      <span className="block text-xs text-ink-2">{p.category} · {p.sku}</span>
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
          <table className="w-full min-w-[560px]">
            <thead className="border-y border-black/5 bg-slate-50">
              <tr><th className="th">Item</th><th className="th w-28">Qty</th><th className="th w-36">Unit price</th><th className="th text-right">Amount</th><th className="th w-10" /></tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {lines.map((l) => {
                const p = byId.get(l.productId)!;
                const over = l.quantity > p.stock;
                return (
                  <tr key={l.productId}>
                    <td className="td"><div className="font-medium">{p.name}</div><div className={`text-xs ${over ? "text-[#b42324]" : "text-ink-2"}`}>{p.stock} {p.unit} available</div></td>
                    <td className="td"><input type="number" min={1} max={p.stock} value={l.quantity} onChange={(e) => update(l.productId, { quantity: Math.max(0, Number(e.target.value)) })} className={`input ${over ? "border-red-400" : ""}`} /></td>
                    <td className="td"><input type="number" min={0} step="0.01" value={l.unitPrice} onChange={(e) => update(l.productId, { unitPrice: Number(e.target.value) })} className="input" /></td>
                    <td className="td tabular text-right font-medium">{money(l.quantity * l.unitPrice)}</td>
                    <td className="td"><button type="button" onClick={() => remove(l.productId)} className="text-ink-2 hover:text-red-600" aria-label="Remove">✕</button></td>
                  </tr>
                );
              })}
              {!lines.length && <tr><td colSpan={5} className="td py-10 text-center text-ink-2">Search above and add products to the bill.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <div className="card h-fit space-y-3 p-4">
        <h2 className="font-semibold">Bill</h2>
        <div><label className="label">Customer name</label><input value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="input" placeholder="Optional" /></div>
        <div><label className="label">Phone</label><input value={customerPhone} onChange={(e) => setCustomerPhone(e.target.value)} className="input" placeholder="Optional" /></div>
        <div>
          <label className="label">Payment</label>
          <div className="grid grid-cols-4 gap-1">
            {["Cash", "UPI", "Card", "Credit"].map((m) => (
              <button type="button" key={m} onClick={() => setPaymentMode(m)} className={`rounded-lg border px-2 py-1.5 text-xs ${paymentMode === m ? "border-brand bg-brand/10 font-medium" : "border-black/10"}`}>{m}</button>
            ))}
          </div>
        </div>
        <div className="flex items-baseline justify-between border-t border-black/10 pt-3">
          <span className="text-sm text-ink-2">{lines.reduce((a, l) => a + l.quantity, 0)} items</span>
          <span className="tabular text-2xl font-semibold">{money(total)}</span>
        </div>
        {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
        {overStock && <p className="text-xs text-[#b42324]">Some quantities are more than available stock.</p>}
        <button onClick={submit} disabled={pending || !lines.length || overStock} className="btn-primary w-full py-2.5">
          {pending ? "Saving…" : "Complete sale"}
        </button>
      </div>
    </div>
  );
}
