"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { deleteStockEntry, updateStockEntry } from "@/app/actions/stock";
import ConfirmButton from "@/components/ConfirmButton";

type E = { id: number; date: string; productId: number; productName: string; unit: string; quantity: number; unitCost: number; supplier: string | null; note: string | null; costText: string };
const ICON = "inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-2 hover:bg-slate-100 hover:text-ink";

export default function StockEntryRow({ e, isAdmin }: { e: E; isAdmin: boolean }) {
  const [editing, setEditing] = useState(false);
  const router = useRouter();
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof updateStockEntry>>, fd: FormData) => {
    const r = await updateStockEntry(prev, fd);
    if (r?.ok) { setEditing(false); router.refresh(); }
    return r;
  }, null);

  if (editing)
    return (
      <tr className="bg-brand/5">
        <td colSpan={6} className="td">
          <form action={action} className="flex flex-wrap items-end gap-2">
            <input type="hidden" name="id" value={e.id} />
            <div className="w-full text-sm font-medium sm:w-auto sm:flex-1">{e.productName}</div>
            <div><label className="label">Qty ({e.unit})</label><input name="quantity" type="number" min={1} defaultValue={e.quantity} className="input w-24 py-1.5" /></div>
            <div><label className="label">Cost / unit</label><input name="unitCost" type="number" min={0} step="0.01" defaultValue={e.unitCost} className="input w-28 py-1.5" /></div>
            <div><label className="label">Supplier</label><input name="supplier" defaultValue={e.supplier ?? ""} className="input w-40 py-1.5" /></div>
            <div><label className="label">Note</label><input name="note" defaultValue={e.note ?? ""} className="input w-32 py-1.5" /></div>
            <button className="btn-primary py-1.5" disabled={pending}><Check className="h-4 w-4" /> Save</button>
            <button type="button" onClick={() => setEditing(false)} className="btn-ghost py-1.5"><X className="h-4 w-4" /> Cancel</button>
            {state?.error && <p className="w-full text-xs text-red-700">{state.error}</p>}
          </form>
        </td>
      </tr>
    );

  return (
    <tr>
      <td className="td text-ink-2">{e.date}</td>
      <td className="td"><Link href={`/products/${e.productId}`} className="hover:underline">{e.productName}</Link><div className="text-xs text-ink-2 md:hidden">{e.date}</div></td>
      <td className="td tabular text-right">+{e.quantity.toLocaleString("en-IN")} <span className="text-xs text-ink-2">{e.unit}</span></td>
      <td className="td tabular text-right">{e.costText}</td>
      <td className="td">{e.supplier ?? <span className="text-ink-2">{e.note ?? "—"}</span>}</td>
      <td className="td">
        {isAdmin && (
          <div className="flex justify-end gap-0.5">
            <button type="button" onClick={() => setEditing(true)} className={ICON} title="Edit" aria-label="Edit"><Pencil className="h-4 w-4" /></button>
            <form action={deleteStockEntry}>
              <input type="hidden" name="id" value={e.id} />
              <ConfirmButton message={`Delete this entry? ${e.quantity} ${e.unit} of ${e.productName} will be removed from stock.`} className={`${ICON} hover:bg-red-50 hover:text-red-600`} title="Delete">
                <Trash2 className="h-4 w-4" />
              </ConfirmButton>
            </form>
          </div>
        )}
      </td>
    </tr>
  );
}
