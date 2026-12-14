"use client";

import { useActionState } from "react";
import { resetDemoData } from "@/app/actions/settings";
import Notice from "@/components/Notice";

export default function ResetDemoForm() {
  const [state, action, pending] = useActionState(resetDemoData, null);
  return (
    <form action={action} className="card max-w-2xl space-y-3 border-red-200 p-5">
      <h2 className="font-semibold">Demo data</h2>
      <p className="text-sm text-ink-2">
        Deletes <b>all</b> products, sales, suppliers, purchase orders, staff users and settings, then loads fresh demo data
        (sales history up to today). Use it before a demo – <b>never on a live shop</b>.
      </p>
      <div className="flex flex-wrap gap-2">
        <input name="confirm" placeholder="Type RESET to confirm" className="input max-w-56" autoComplete="off" />
        <button className="btn-danger" disabled={pending}>{pending ? "Loading demo data… (up to a minute)" : "Reset to demo data"}</button>
      </div>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
    </form>
  );
}
