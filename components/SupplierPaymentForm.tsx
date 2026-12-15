"use client";

import { useActionState, useRef } from "react";
import { IndianRupee } from "lucide-react";
import { useRouter } from "next/navigation";
import { addSupplierPayment } from "@/app/actions/suppliers";
import Notice from "@/components/Notice";

export default function SupplierPaymentForm({ supplierId, due }: { supplierId: number; due: number }) {
  const router = useRouter();
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof addSupplierPayment>>, fd: FormData) => {
    const r = await addSupplierPayment(prev, fd);
    if (r?.ok) { ref.current?.reset(); router.refresh(); }
    return r;
  }, null);
  return (
    <form ref={ref} action={action} className="space-y-3">
      <input type="hidden" name="supplierId" value={supplierId} />
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Amount paid (₹) *</label><input key={due} name="amount" type="number" min={1} step="0.01" required defaultValue={due > 0 ? due : undefined} className="input" /></div>
        <div><label className="label">Paid by</label><select name="mode" className="input"><option>Cash</option><option>UPI</option><option>Bank</option><option>Cheque</option></select></div>
      </div>
      <div><label className="label">Note</label><input name="note" className="input" placeholder="e.g. Cheque no., bill no." /></div>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
      <button className="btn-primary w-full" disabled={pending}><IndianRupee className="h-4 w-4" /> {pending ? "Saving..." : "Save payment"}</button>
    </form>
  );
}
