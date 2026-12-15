"use client";

import { useActionState, useState } from "react";
import { Undo2 } from "lucide-react";
import { createReturn } from "@/app/actions/returns";
import Notice from "@/components/Notice";
import { money } from "@/lib/format";

type Item = { id: number; name: string; unit: string; sold: number; left: number; perUnit: number; billed: string };

export default function ReturnForm({ saleId, items, paid, net }: { saleId: number; items: Item[]; paid: number; net: number }) {
  const [state, action, pending] = useActionState(createReturn, null);
  const [qty, setQty] = useState<Record<number, number>>({});
  const amount = items.reduce((a, i) => a + Math.min(qty[i.id] || 0, i.left) * i.perUnit, 0);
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
            <div className="flex items-center gap-2">
              <input
                name={`qty_${i.id}`} type="number" min={0} max={i.left} disabled={i.left === 0} value={qty[i.id] ?? ""}
                onChange={(e) => setQty((q) => ({ ...q, [i.id]: Math.max(0, Math.min(i.left, Math.floor(Number(e.target.value) || 0))) }))}
                className="input w-24" placeholder="0" aria-label={`Return quantity for ${i.name}`}
              />
              <span className="w-20 text-xs text-ink-2">of {i.left} {i.unit}</span>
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
