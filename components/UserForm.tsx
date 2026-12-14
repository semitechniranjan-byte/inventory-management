"use client";

import { useActionState, useEffect, useRef } from "react";
import { createUser } from "@/app/actions/users";
import Notice from "@/components/Notice";

export default function UserForm() {
  const [state, action, pending] = useActionState(createUser, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok) ref.current?.reset(); }, [state]);
  return (
    <form ref={ref} action={action} className="card space-y-3 p-4">
      <h2 className="font-semibold">Add user</h2>
      <div><label className="label">Name *</label><input name="name" required className="input" /></div>
      <div><label className="label">Email (login) *</label><input name="email" type="email" required className="input" /></div>
      <div><label className="label">Password *</label><input name="password" type="text" minLength={6} required className="input" placeholder="min 6 characters" /></div>
      <div>
        <label className="label">Role</label>
        <select name="role" className="input" defaultValue="STAFF">
          <option value="STAFF">Staff – billing, stock in, view products &amp; alerts</option>
          <option value="ADMIN">Admin – everything incl. reports, profit, settings</option>
        </select>
      </div>
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
      <button className="btn-primary w-full" disabled={pending}>Create user</button>
    </form>
  );
}
