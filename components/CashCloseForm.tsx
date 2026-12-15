"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";
import { Calculator } from "lucide-react";
import { saveCashClose } from "@/app/actions/closing";
import Notice from "@/components/Notice";
import { money } from "@/lib/format";

/** Opening cash + cash in − cash out = expected in drawer; compare with what was counted. */
export default function CashCloseForm({ day, cashIn, cashOut, opening, counted, note, by }: { day: string; cashIn: number; cashOut: number; opening: number; counted: number | null; note: string | null; by: string | null }) {
  const router = useRouter();
  const [op, setOp] = useState(opening ? String(opening) : "");
  const [ct, setCt] = useState(counted === null ? "" : String(counted));
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof saveCashClose>>, fd: FormData) => {
    const r = await saveCashClose(prev, fd);
    if (r?.ok) router.refresh();
    return r;
  }, null);
  const expected = (Number(op) || 0) + cashIn - cashOut;
  const diff = ct === "" ? null : Math.round((Number(ct) - expected) * 100) / 100;
  return (
    <form action={action} className="card mb-4 p-4">
      <h2 className="mb-3 flex items-center gap-2 font-semibold"><Calculator className="h-4 w-4 text-brand" /> Cash drawer check</h2>
      <input type="hidden" name="day" value={day} />
      <div className="grid gap-4 md:grid-cols-[1fr_1fr_1.2fr]">
        <div className="space-y-3">
          <div><label className="label">Opening cash (₹)</label><input name="opening" type="number" min={0} step="0.01" value={op} onChange={(e) => setOp(e.target.value)} className="input" placeholder="Cash in drawer at start" /></div>
          <div><label className="label">Cash counted at closing (₹)</label><input name="counted" type="number" min={0} step="0.01" value={ct} onChange={(e) => setCt(e.target.value)} className="input" placeholder="Count the drawer" /></div>
        </div>
        <div className="tabular space-y-1.5 rounded-lg bg-slate-50 p-3 text-sm">
          <div className="flex justify-between"><span className="text-ink-2">Opening</span><span>{money(Number(op) || 0)}</span></div>
          <div className="flex justify-between"><span className="text-ink-2">+ Cash received</span><span className="text-emerald-700">{money(cashIn)}</span></div>
          <div className="flex justify-between"><span className="text-ink-2">− Cash paid out</span><span className="text-[#b42324]">{money(cashOut)}</span></div>
          <div className="flex justify-between border-t border-black/10 pt-1.5 font-semibold"><span>Should be in drawer</span><span>{money(expected)}</span></div>
        </div>
        <div className="space-y-3">
          <div className={`rounded-lg p-3 text-center ${diff === null ? "bg-slate-50 text-ink-2" : Math.abs(diff) < 1 ? "bg-emerald-50 text-emerald-800" : diff < 0 ? "bg-red-50 text-[#b42324]" : "bg-amber-50 text-amber-800"}`}>
            <div className="text-xs font-medium uppercase tracking-wide">Difference</div>
            <div className="tabular text-2xl font-semibold">{diff === null ? "—" : `${diff > 0 ? "+" : ""}${money(diff)}`}</div>
            <div className="text-xs">{diff === null ? "Enter the counted cash" : Math.abs(diff) < 1 ? "Cash matches" : diff < 0 ? "Cash is short" : "Extra cash in drawer"}</div>
          </div>
          <input name="note" defaultValue={note ?? ""} className="input" placeholder="Note (e.g. reason for difference)" />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3 print:hidden">
        <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save cash count"}</button>
        {by && <span className="text-xs text-ink-2">Last saved by {by}</span>}
        {state?.error && <Notice tone="error">{state.error}</Notice>}
        {state?.ok && <Notice tone="success">{state.ok}</Notice>}
      </div>
    </form>
  );
}
