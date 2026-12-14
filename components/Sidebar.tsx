"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logout } from "@/app/actions/auth";

const NAV = [
  { href: "/", label: "Dashboard", icon: "📊" },
  { href: "/sales/new", label: "New Sale", icon: "🧾" },
  { href: "/sales", label: "Sales", icon: "💰" },
  { href: "/products", label: "Products", icon: "📦" },
  { href: "/stock", label: "Stock In", icon: "🚚" },
  { href: "/alerts", label: "Re-order Alerts", icon: "🔔", badge: true },
  { href: "/reports", label: "Reports", icon: "📈" },
  { href: "/categories", label: "Categories", icon: "🗂️" },
];

export default function Sidebar({ alertCount, shop }: { alertCount: number; shop: string }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const active = (href: string) =>
    href === "/" ? path === "/" : href === "/sales" ? path === "/sales" || /^\/sales\/\d+/.test(path) : path.startsWith(href);

  return (
    <>
      {/* mobile top bar */}
      <div className="sticky top-0 z-30 flex print:hidden items-center justify-between border-b border-black/10 bg-white px-4 py-3 lg:hidden">
        <button onClick={() => setOpen(true)} className="btn-ghost px-2.5 py-1.5" aria-label="Open menu">☰</button>
        <span className="font-semibold">{shop}</span>
        <Link href="/alerts" className="relative px-2 text-lg" aria-label={`${alertCount} re-order alerts`}>
          🔔
          {alertCount > 0 && (
            <span className="absolute -right-0.5 -top-1 rounded-full bg-critical px-1.5 text-[10px] font-bold text-white">{alertCount}</span>
          )}
        </Link>
      </div>
      {open && <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex print:hidden w-60 flex-col border-r border-black/10 bg-white transition-transform lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center gap-2.5 px-5 py-5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand text-white">📦</div>
          <div>
            <div className="font-semibold leading-tight">{shop}</div>
            <div className="text-xs text-ink-2">Inventory manager</div>
          </div>
        </div>
        <nav className="flex-1 space-y-0.5 px-3">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              onClick={() => setOpen(false)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm ${
                active(n.href) ? "bg-brand/10 font-medium text-[#1757ac]" : "text-ink hover:bg-slate-100"
              }`}
            >
              <span className="w-5 text-center">{n.icon}</span>
              <span className="flex-1">{n.label}</span>
              {n.badge && alertCount > 0 && (
                <span className="rounded-full bg-critical px-2 py-0.5 text-xs font-semibold text-white">{alertCount}</span>
              )}
            </Link>
          ))}
        </nav>
        <form action={logout} className="border-t border-black/10 p-3">
          <button className="w-full rounded-lg px-3 py-2 text-left text-sm text-ink-2 hover:bg-slate-100">↩ Sign out</button>
        </form>
      </aside>
    </>
  );
}
