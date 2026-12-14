"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { logout } from "@/app/actions/auth";

type Item = { href: string; label: string; icon: string; badge?: boolean; admin?: boolean };
const NAV: { title?: string; items: Item[] }[] = [
  {
    items: [
      { href: "/", label: "Dashboard", icon: "📊", admin: true },
      { href: "/sales/new", label: "New Sale", icon: "🧾" },
      { href: "/sales", label: "Sales", icon: "💰" },
      { href: "/customers", label: "Customers", icon: "👥" },
    ],
  },
  {
    title: "Inventory",
    items: [
      { href: "/products", label: "Products", icon: "📦" },
      { href: "/alerts", label: "Re-order Alerts", icon: "🔔", badge: true },
      { href: "/stock", label: "Stock In", icon: "🚚" },
      { href: "/purchase-orders", label: "Purchase Orders", icon: "📋", admin: true },
      { href: "/suppliers", label: "Suppliers", icon: "🏭", admin: true },
      { href: "/categories", label: "Categories", icon: "🗂️", admin: true },
    ],
  },
  {
    title: "Admin",
    items: [
      { href: "/reports", label: "Reports", icon: "📈", admin: true },
      { href: "/users", label: "Staff & Users", icon: "🔑", admin: true },
      { href: "/settings", label: "Shop Settings", icon: "⚙️", admin: true },
    ],
  },
];

export default function Sidebar({ alertCount, shop, user }: { alertCount: number; shop: string; user: { name: string; role: string } }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const isAdmin = user.role === "ADMIN";
  const active = (href: string) =>
    href === "/" ? path === "/" : href === "/sales" ? path === "/sales" || /^\/sales\/\d+/.test(path) : path.startsWith(href);

  return (
    <>
      <div className="sticky top-0 z-30 flex items-center justify-between border-b border-black/10 bg-white px-4 py-3 print:hidden lg:hidden">
        <button onClick={() => setOpen(true)} className="btn-ghost px-2.5 py-1.5" aria-label="Open menu">☰</button>
        <span className="font-semibold">{shop}</span>
        <Link href="/alerts" className="relative px-2 text-lg" aria-label={`${alertCount} re-order alerts`}>
          🔔
          {alertCount > 0 && <span className="absolute -right-0.5 -top-1 rounded-full bg-critical px-1.5 text-[10px] font-bold text-white">{alertCount}</span>}
        </Link>
      </div>
      {open && <div className="fixed inset-0 z-40 bg-black/30 lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-60 flex-col border-r border-black/10 bg-white transition-transform print:hidden lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center gap-2.5 px-5 py-4">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white">📦</div>
          <div className="min-w-0">
            <div className="truncate font-semibold leading-tight">{shop}</div>
            <div className="text-xs text-ink-2">Inventory manager</div>
          </div>
        </div>
        <nav className="flex-1 space-y-3 overflow-y-auto px-3 pb-3">
          {NAV.map((sec, i) => {
            const items = sec.items.filter((n) => isAdmin || !n.admin);
            if (!items.length) return null;
            return (
              <div key={i}>
                {sec.title && <div className="px-3 pb-1 text-[11px] font-semibold uppercase tracking-wider text-ink-2/80">{sec.title}</div>}
                <div className="space-y-0.5">
                  {items.map((n) => (
                    <Link
                      key={n.href}
                      href={n.href}
                      onClick={() => setOpen(false)}
                      className={`flex items-center gap-3 rounded-lg px-3 py-1.5 text-sm ${active(n.href) ? "bg-brand/10 font-medium text-[#1757ac]" : "text-ink hover:bg-slate-100"}`}
                    >
                      <span className="w-5 text-center">{n.icon}</span>
                      <span className="flex-1">{n.label}</span>
                      {n.badge && alertCount > 0 && <span className="rounded-full bg-critical px-2 py-0.5 text-xs font-semibold text-white">{alertCount}</span>}
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
        </nav>
        <div className="border-t border-black/10 p-3">
          <div className="px-3 pb-1 text-xs text-ink-2">
            Signed in as <span className="font-medium text-ink">{user.name}</span> · {isAdmin ? "Admin" : "Staff"}
          </div>
          <form action={logout}>
            <button className="w-full rounded-lg px-3 py-1.5 text-left text-sm text-ink-2 hover:bg-slate-100">↩ Sign out</button>
          </form>
        </div>
      </aside>
    </>
  );
}
