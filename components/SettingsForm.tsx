"use client";

import { useActionState } from "react";
import { saveSettings } from "@/app/actions/settings";

type F = { key: string; label: string; placeholder: string };

export default function SettingsForm({ fields, values }: { fields: readonly F[]; values: Record<string, string> }) {
  const [state, action, pending] = useActionState(saveSettings, null);
  return (
    <form action={action} className="card max-w-2xl space-y-4 p-5">
      {fields.map((f) => (
        <div key={f.key}>
          <label className="label">{f.label}</label>
          {f.key === "address" || f.key === "invoiceFooter" ? (
            <textarea name={f.key} defaultValue={values[f.key]} placeholder={f.placeholder} rows={2} className="input" />
          ) : (
            <input name={f.key} defaultValue={values[f.key]} placeholder={f.placeholder} className="input" />
          )}
        </div>
      ))}
      {state?.ok && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-[#006c10]">✓ {state.ok}</p>}
      <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save settings"}</button>
    </form>
  );
}
