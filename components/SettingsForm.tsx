"use client";

import { useActionState } from "react";
import { saveSettings } from "@/app/actions/settings";
import Notice from "@/components/Notice";
import PhotoPicker from "@/components/PhotoPicker";

type F = { key: string; label: string; placeholder: string };

export default function SettingsForm({ fields, values }: { fields: readonly F[]; values: Record<string, string> }) {
  const [state, action, pending] = useActionState(saveSettings, null);
  return (
    <form action={action} className="card max-w-2xl space-y-4 p-5">
      <div>
        <label className="label">Shop logo</label>
        <PhotoPicker current={values.logo || null} name="logo" removeName="removeLogo" max={320} png what="logo" hint="Shown on bills and quotations. A square or wide logo works best." />
      </div>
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
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
      <button className="btn-primary" disabled={pending}>{pending ? "Saving…" : "Save settings"}</button>
    </form>
  );
}
