"use client";

import { useActionState } from "react";
import { IndianRupee } from "lucide-react";
import { useRouter } from "next/navigation";
import { receiveCustomerPayment } from "@/app/actions/sales";
import Notice from "@/components/Notice";

/** Receive one amount for all of a customer's unpaid bills (oldest bill is settled first). */
export default function CustomerPaymentForm({ billIds, due }: { billIds: number[]; due: number }) {
  const router = useRouter();
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof receiveCustomerPayment>>, fd: FormData) => {
    const r = await receiveCustomerPayment(prev, fd);
    if (r?.ok) router.refresh();
    return r;
  }, null);
  return (
    <form action={action} className="mt-3 space-y-2 rounded-lg border border-black/10 bg-slate-50/60 p-3">
      <input type="hidden" name="billIds" value={billIds.join(",")} />
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-[1fr_120px_1fr_auto] sm:items-end">
        <div><label className="label">Amount (₹)</label><input key={due} name="amount" type="number" min={1} max={due} step="0.01" defaultValue={due} required className="input bg-white" /></div>
        <div><label className="label">Paid by</label><select name="mode" className="input bg-white">{["Cash", "UPI", "Card", "Cheque"].map((m) => <option key={m}>{m}</option>)}</select></div>
        <div className="col-span-2 sm:col-span-1"><label className="label">Note</label><input name="note" className="input bg-white" placeholder="Optional" /></div>
        <button className="btn-primary col-span-2 sm:col-span-1" disabled={pending}><IndianRupee className="h-4 w-4" /> {pending ? "Saving..." : "Receive"}</button>
      </div>
      <p className="text-xs text-ink-2">The oldest bill is cleared first, then the next one.</p>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
    </form>
  );
}
