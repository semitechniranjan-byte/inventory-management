"use client";

import { useActionState, useState } from "react";
import { Undo2 } from "lucide-react";
import { createReturn } from "@/app/actions/returns";
import Notice from "@/components/Notice";
import { money } from "@/lib/format";

type Item = { id: number; name: string; unit: string; sold: number; left: number; perUnit: number; billed: string; altUnit: string | null; altFactor: number | null };

export default function ReturnForm({ saleId, items, paid, net }: { saleId: number; items: Item[]; paid: number; net: number }) {
  const [state, action, pending] = useActionState(createReturn, null);
  const [qty, setQty] = useState<Record<number, number>>({});
  const [alt, setAlt] = useState<Record<number, boolean>>({});
  const factor = (i: Item) => (alt[i.id] && i.altFactor ? i.altFactor : 1);
  const base = (i: Item) => Math.min((qty[i.id] || 0) * factor(i), i.left);
  const amount = items.reduce((a, i) => a + base(i) * i.perUnit, 0);
  const refund = Math.max(0, paid - (net - amount));
  const adjusted = amount - refund;
  return (
    <form action={action} className="grid gap-4 lg:grid-cols-[1fr_320px]">
      <input type="hidden" name="saleId" value={saleId} />
      <div className="card divide-y divide-black/5">
        {items.map((i) => (
          <div key={i.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="min-w-0">
              <div className="font-medium">{i.name}</div>
              <div className="text-xs text-ink-2">Billed {i.billed} · {money(i.perUnit)} per {i.unit}{i.left < i.sold ? ` · ${i.sold - i.left} ${i.unit} already returned` : ""}</div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input type="hidden" name={`qty_${i.id}`} value={base(i)} />
              <input
                type="number" min={0} disabled={i.left === 0} value={qty[i.id] ?? ""}
                onChange={(e) => setQty((q) => ({ ...q, [i.id]: Math.max(0, Math.min(Math.floor(i.left / factor(i)), Math.floor(Number(e.target.value) || 0))) }))}
                className="input w-24" placeholder="0" aria-label={`Return quantity for ${i.name}`}
              />
              {i.altUnit && i.altFactor && i.left >= i.altFactor ? (
                <select value={alt[i.id] ? "alt" : "base"} onChange={(e) => { setAlt((a) => ({ ...a, [i.id]: e.target.value === "alt" })); setQty((q) => ({ ...q, [i.id]: 0 })); }} className="input w-auto px-2 py-1.5 text-sm" aria-label="Unit">
                  <option value="base">{i.unit}</option>
                  <option value="alt">{i.altUnit}</option>
                </select>
              ) : <span className="text-sm text-ink-2">{i.unit}</span>}
              <span className="w-full text-xs text-ink-2 sm:w-auto">of {i.left} {i.unit}{alt[i.id] && base(i) > 0 ? ` · = ${base(i)} ${i.unit}` : ""}</span>
            </div>
          </div>
        ))}
      </div>
      <div className="card h-fit space-y-3 p-4">
        <h2 className="font-semibold">Return summary</h2>
        <div className="tabular space-y-1 text-sm">
          <div className="flex justify-between"><span className="text-ink-2">Return value</span><span className="font-semibold">{money(amount)}</span></div>
          {adjusted > 0.009 && <div className="flex justify-between"><span className="text-ink-2">Taken off balance due</span><span>{money(adjusted)}</span></div>}
          <div className="flex justify-between"><span className="text-ink-2">Refund to customer</span><span className="font-semibold text-[#b42324]">{money(refund)}</span></div>
        </div>
        {refund > 0.009 && (
          <div>
            <label className="label">Refund by</label>
            <select name="refundMode" className="input"><option>Cash</option><option>UPI</option><option>Card</option></select>
          </div>
        )}
        <div><label className="label">Reason / note</label><input name="note" className="input" placeholder="e.g. Damaged, wrong size" /></div>
        {state?.error && <Notice tone="error">{state.error}</Notice>}
        <button className="btn-primary w-full py-2.5" disabled={pending || amount <= 0}><Undo2 className="h-4 w-4" /> {pending ? "Saving…" : "Save return"}</button>
        <p className="text-xs text-ink-2">Returned items go back into stock.</p>
      </div>
    </form>
  );
}
