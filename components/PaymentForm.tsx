"use client";

import { useActionState, useEffect } from "react";
import { IndianRupee } from "lucide-react";
import { addPayment } from "@/app/actions/sales";
import Notice from "@/components/Notice";

export default function PaymentForm({ saleId, due }: { saleId: number; due: number }) {
  const [state, action, pending] = useActionState(addPayment, null);
  // Full reload so the bill, balance and history all show the new payment.
  useEffect(() => { if (state?.ok) window.location.reload(); }, [state]);
  return (
    <form action={action} className="grid gap-2 sm:grid-cols-[140px_120px_1fr_auto] sm:items-end">
      <input type="hidden" name="saleId" value={saleId} />
      <div>
        <label className="label">Amount (₹)</label>
        <input name="amount" type="number" min={1} max={due} step="0.01" defaultValue={due} required className="input" />
      </div>
      <div>
        <label className="label">Paid by</label>
        <select name="mode" className="input" defaultValue="Cash">
          {["Cash", "UPI", "Card"].map((m) => <option key={m}>{m}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Note</label>
        <input name="note" className="input" placeholder="Optional" />
      </div>
      <button className="btn-primary" disabled={pending}><IndianRupee className="h-4 w-4" /> {pending ? "Saving..." : "Receive"}</button>
      {state?.error && <div className="sm:col-span-4"><Notice tone="error">{state.error}</Notice></div>}
      {state?.ok && <div className="sm:col-span-4"><Notice tone="success">{state.ok}</Notice></div>}
    </form>
  );
}
