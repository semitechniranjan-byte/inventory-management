"use client";

import { useActionState, useState } from "react";
import { BarChart3, BellRing, Boxes, Eye, EyeOff, Loader2, Lock, Mail, ReceiptText } from "lucide-react";
import { login } from "@/app/actions/auth";
import Notice from "@/components/Notice";

const POINTS = [
  { icon: BarChart3, title: "Sales at a glance", text: "Daily, monthly and yearly sales with profit." },
  { icon: BellRing, title: "Re-order before you run out", text: "Alerts based on selling speed and supplier delivery time." },
  { icon: ReceiptText, title: "GST billing", text: "GST invoices with discount, UPI QR and WhatsApp sharing." },
];

export default function LoginPage() {
  const [state, action, pending] = useActionState(login, null);
  const [show, setShow] = useState(false);
  const shop = process.env.NEXT_PUBLIC_SHOP_NAME || "StockPilot";

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      {/* brand panel */}
      <section className="relative hidden overflow-hidden bg-[#0f2f5c] p-12 text-white lg:flex lg:flex-col lg:justify-between">
        <div className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-white/5" aria-hidden />
        <div className="absolute -bottom-32 -left-20 h-96 w-96 rounded-full bg-white/5" aria-hidden />
        <div className="relative flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/10"><Boxes className="h-5 w-5" /></div>
          <span className="text-lg font-semibold">{shop}</span>
        </div>
        <div className="relative max-w-md">
          <h2 className="text-3xl font-semibold leading-tight">Inventory, sales and stock — in one place.</h2>
          <ul className="mt-8 space-y-5">
            {POINTS.map((p) => (
              <li key={p.title} className="flex gap-3">
                <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10"><p.icon className="h-4.5 w-4.5" /></div>
                <div>
                  <div className="font-medium">{p.title}</div>
                  <div className="text-sm text-white/70">{p.text}</div>
                </div>
              </li>
            ))}
          </ul>
        </div>
        <div className="relative text-xs text-white/50">© {new Date().getFullYear()} {shop}</div>
      </section>

      {/* form */}
      <section className="flex items-center justify-center p-6">
        <form action={action} className="w-full max-w-sm space-y-5">
          <div>
            <div className="mb-6 flex items-center gap-2.5 lg:hidden">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand text-white"><Boxes className="h-5 w-5" /></div>
              <span className="text-lg font-semibold">{shop}</span>
            </div>
            <h1 className="text-2xl font-semibold tracking-tight">Sign in</h1>
            <p className="mt-1 text-sm text-ink-2">Enter your email and password to continue.</p>
          </div>

          <div>
            <label className="label" htmlFor="email">Email</label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
              <input
                id="email" name="email" type="email" required autoComplete="username"
                key={state?.email} defaultValue={state?.email}
                placeholder="you@example.com" className="input py-2.5 pl-9"
              />
            </div>
          </div>

          <div>
            <label className="label" htmlFor="password">Password</label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-2" aria-hidden />
              <input
                id="password" name="password" type={show ? "text" : "password"} required autoComplete="current-password"
                placeholder="••••••••" className="input py-2.5 pl-9 pr-11"
              />
              <button
                type="button"
                onClick={() => setShow((v) => !v)}
                className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-ink-2 hover:bg-slate-100 hover:text-ink"
                aria-label={show ? "Hide password" : "Show password"}
                aria-pressed={show}
                title={show ? "Hide password" : "Show password"}
              >
                {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          {state?.error && <Notice tone="error">{state.error}</Notice>}

          <button className="btn-primary w-full py-2.5" disabled={pending}>
            {pending ? <><Loader2 className="h-4 w-4 animate-spin" /> Signing in…</> : "Sign in"}
          </button>
          <p className="text-center text-xs text-ink-2">Forgot your password? Ask the shop owner to reset it.</p>
        </form>
      </section>
    </main>
  );
}
