"use client";

import { useRouter } from "next/navigation";
import { useActionState, useState } from "react";
import { clearTransactions, deleteAllProducts, deleteSavedCustomers, zeroStock, type ResetState } from "@/app/actions/reset";
import Notice from "@/components/Notice";

function useResetAction(fn: (p: ResetState, fd: FormData) => Promise<ResetState>) {
  const router = useRouter();
  return useActionState(async (prev: ResetState, fd: FormData) => {
    const r = await fn(prev, fd);
    if (r?.ok) router.refresh();
    return r;
  }, null);
}

export function ClearTransactionsForm({ total }: { total: number }) {
  const [state, action, pending] = useResetAction(clearTransactions);
  const [word, setWord] = useState("");
  const [backup, setBackup] = useState(false);
  return (
    <form action={action} className="space-y-3">
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" name="backup" value="1" checked={backup} onChange={(e) => setBackup(e.target.checked)} className="mt-0.5 h-4 w-4 accent-[#dc3c3d]" />
        <span>I have downloaded a backup and understand these {total.toLocaleString("en-IN")} records will be deleted permanently.</span>
      </label>
      <div className="flex flex-wrap items-center gap-2">
        <input name="confirm" value={word} onChange={(e) => setWord(e.target.value)} placeholder="Type RESET" className="input max-w-44" autoComplete="off" aria-label="Type RESET to confirm" />
        <button
          className="btn inline-flex bg-[#dc3c3d] text-white hover:bg-[#b42324]"
          disabled={pending || word !== "RESET" || !backup}
          onClick={(e) => { if (!confirm("Delete all sales and other transactions now? This cannot be undone.")) e.preventDefault(); }}
        >
          {pending ? "Clearing…" : "Clear all transactions"}
        </button>
      </div>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
    </form>
  );
}

export function ZeroStockForm() {
  const [state, action, pending] = useResetAction(zeroStock);
  const [word, setWord] = useState("");
  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input name="confirm" value={word} onChange={(e) => setWord(e.target.value)} placeholder="Type ZERO" className="input max-w-44" autoComplete="off" aria-label="Type ZERO to confirm" />
        <button
          className="btn-danger"
          disabled={pending || word !== "ZERO"}
          onClick={(e) => { if (!confirm("Set the stock of every product to 0?")) e.preventDefault(); }}
        >
          {pending ? "Updating…" : "Set all stock to 0"}
        </button>
      </div>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
    </form>
  );
}

export function DeleteProductsForm({ count }: { count: number }) {
  const [state, action, pending] = useResetAction(deleteAllProducts);
  const [word, setWord] = useState("");
  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input name="confirm" value={word} onChange={(e) => setWord(e.target.value)} placeholder="Type DELETE" className="input max-w-44" autoComplete="off" aria-label="Type DELETE to confirm" />
        <button
          className="btn-danger"
          disabled={pending || word !== "DELETE" || count === 0}
          onClick={(e) => { if (!confirm(`Delete all ${count} products? This cannot be undone.`)) e.preventDefault(); }}
        >
          {pending ? "Deleting…" : "Delete all products"}
        </button>
      </div>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
    </form>
  );
}

export function DeleteCustomersForm({ count }: { count: number }) {
  const [state, action, pending] = useResetAction(deleteSavedCustomers);
  const [word, setWord] = useState("");
  return (
    <form action={action} className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <input name="confirm" value={word} onChange={(e) => setWord(e.target.value)} placeholder="Type DELETE" className="input max-w-44" autoComplete="off" aria-label="Type DELETE to delete customers" />
        <button
          className="btn-danger"
          disabled={pending || word !== "DELETE" || count === 0}
          onClick={(e) => { if (!confirm(`Delete all ${count} saved customers? This cannot be undone.`)) e.preventDefault(); }}
        >
          {pending ? "Deleting…" : "Delete all saved customers"}
        </button>
      </div>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
    </form>
  );
}
