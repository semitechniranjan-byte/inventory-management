"use client";

import { useActionState, useEffect, useRef } from "react";
import { saveSupplier } from "@/app/actions/suppliers";

type S = { id: number; name: string; phone: string | null; email: string | null; address: string | null; gstin: string | null };

export default function SupplierForm({ supplier, compact }: { supplier?: S; compact?: boolean }) {
  const [state, action, pending] = useActionState(saveSupplier, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && !supplier) ref.current?.reset(); }, [state, supplier]);
  const s = supplier;
  return (
    <form ref={ref} action={action} className={compact ? "space-y-2" : "card space-y-3 p-4"}>
      {!compact && <h2 className="font-semibold">Add supplier</h2>}
      {s && <input type="hidden" name="id" value={s.id} />}
      <div className={compact ? "grid gap-2 sm:grid-cols-2" : "space-y-3"}>
        <div><label className="label">Name *</label><input name="name" required defaultValue={s?.name} className="input" /></div>
        <div><label className="label">Phone / WhatsApp</label><input name="phone" defaultValue={s?.phone ?? ""} className="input" placeholder="98xxxxxxxx" /></div>
        <div><label className="label">Email</label><input name="email" type="email" defaultValue={s?.email ?? ""} className="input" /></div>
        <div><label className="label">GSTIN</label><input name="gstin" defaultValue={s?.gstin ?? ""} className="input" /></div>
        <div className={compact ? "sm:col-span-2" : ""}><label className="label">Address</label><input name="address" defaultValue={s?.address ?? ""} className="input" /></div>
      </div>
      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-[#006c10]">✓ {state.ok}</p>}
      <button className={compact ? "btn-ghost" : "btn-primary w-full"} disabled={pending}>{s ? "Save" : "Add supplier"}</button>
    </form>
  );
}
