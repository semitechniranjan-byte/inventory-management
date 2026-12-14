"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { updateSaleDetails } from "@/app/actions/sales";
import Notice from "@/components/Notice";

type S = { id: number; customerName: string | null; customerPhone: string | null; paymentMode: string };

export default function SaleEditForm({ sale }: { sale: S }) {
  const [state, action, pending] = useActionState(updateSaleDetails, null);
  const router = useRouter();
  useEffect(() => { if (state?.ok) router.refresh(); }, [state, router]);
  return (
    <form action={action} className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_140px_auto] sm:items-end">
      <input type="hidden" name="id" value={sale.id} />
      <div><label className="label">Customer name</label><input name="customerName" defaultValue={sale.customerName ?? ""} className="input" /></div>
      <div><label className="label">Phone</label><input name="customerPhone" defaultValue={sale.customerPhone ?? ""} className="input" /></div>
      <div>
        <label className="label">Payment</label>
        <select name="paymentMode" defaultValue={sale.paymentMode} className="input">
          {["Cash", "UPI", "Card", "Credit"].map((m) => <option key={m}>{m}</option>)}
        </select>
      </div>
      <button className="btn-primary" disabled={pending}>{pending ? "Saving..." : "Save"}</button>
      {state?.ok && <div className="sm:col-span-4"><Notice tone="success">{state.ok}</Notice></div>}
    </form>
  );
}
