"use client";

import { useActionState, useEffect, useRef } from "react";
import { createCategory } from "@/app/actions/categories";

export default function CategoryAddForm({ parents }: { parents: { id: number; name: string }[] }) {
  const [state, action, pending] = useActionState(createCategory, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="card space-y-3 p-4">
      <h2 className="font-semibold">Add category</h2>
      <div><label className="label">Name *</label><input name="name" required className="input" placeholder="e.g. Wardrobe, Paint, Smartwatch" /></div>
      <div>
        <label className="label">Belongs to</label>
        <select name="parentId" className="input" defaultValue="">
          <option value="">— New main category —</option>
          {parents.map((p) => <option key={p.id} value={p.id}>Sub-category of {p.name}</option>)}
        </select>
      </div>
      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-[#006c10]">✓ {state.ok}</p>}
      <button className="btn-primary w-full" disabled={pending}>Add</button>
    </form>
  );
}
