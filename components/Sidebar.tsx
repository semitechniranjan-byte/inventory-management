"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell, Boxes, ClipboardList, Factory, FolderTree, KeyRound, LayoutDashboard, LineChart, LogOut, Menu,
  Package, ReceiptText, Settings, Truck, Users, Wallet, type LucideIcon,
} from "lucide-react";
import { logout } from "@/app/actions/auth";

type Item = { href: string; label: string; icon: LucideIcon; badge?: boolean; admin?: boolean };
const NAV: { title?: string; items: Item[] }[] = [
  {
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard, admin: true },
      { href: "/sales/new", label: "New Sale", icon: ReceiptText },
      { href: "/sales", label: "Sales", icon: Wallet },
      { href: "/customers", label: "Customers", icon: Users },
    ],
  },
  {
    title: "Inventory",
    items: [
      { href: "/products", label: "Products", icon: Package },
      { href: "/alerts", label: "Re-order Alerts", icon: Bell, badge: true },
      { href: "/stock", label: "Stock In", icon: Truck },
      { href: "/purchase-orders", label: "Purchase Orders", icon: ClipboardList, admin: true },
      { href: "/suppliers", label: "Suppliers", icon: Factory, admin: true },
      { href: "/categories", label: "Categories", icon: FolderTree, admin: true },
    ],
  },
  {
    title: "Admin",
    items: [
      { href: "/reports", label: "Reports", icon: LineChart, admin: true },
      { href: "/users", label: "Staff & Users", icon: KeyRound, admin: true },
      { href: "/settings", label: "Shop Settings", icon: Settings, admin: true },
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
      <div className="sticky top-0 z-30 flex items-center justify-between bg-[#0b1f3a] px-3 py-2.5 text-white shadow-sm print:hidden lg:hidden">
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-white/10" aria-label="Open menu"><Menu className="h-5 w-5" /></button>
        <span className="truncate px-2 font-semibold">{shop}</span>
        <Link href="/alerts" className="relative rounded-lg p-2 text-white/90 hover:bg-white/10" aria-label={`${alertCount} re-order alerts`}>
          <Bell className="h-5 w-5" />
          {alertCount > 0 && <span className="absolute -right-1 -top-0.5 rounded-full bg-critical px-1.5 text-[10px] font-bold text-white">{alertCount}</span>}
        </Link>
      </div>
      {open && <div className="fixed inset-0 z-40 bg-black/40 backdrop-blur-[1px] lg:hidden" onClick={() => setOpen(false)} />}
      <aside className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-[#0b1f3a] text-white shadow-xl transition-transform duration-200 print:hidden lg:w-60 lg:shadow-none lg:translate-x-0 ${open ? "translate-x-0" : "-translate-x-full"}`}>
        <div className="flex items-center gap-2.5 border-b border-white/10 px-5 py-4">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-brand text-white shadow-sm"><Boxes className="h-4.5 w-4.5" /></div>
          <div className="min-w-0">
            <div className="truncate font-semibold leading-tight">{shop}</div>
            <div className="text-xs text-white/50">Inventory manager</div>
          </div>
        </div>
        <nav className="flex-1 space-y-4 overflow-y-auto px-3 py-4">
          {NAV.map((sec, i) => {
            const items = sec.items.filter((n) => isAdmin || !n.admin);
            if (!items.length) return null;
            return (
              <div key={i}>
                {sec.title && <div className="px-3 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-white/40">{sec.title}</div>}
                <div className="space-y-0.5">
                  {items.map((n) => {
                    const on = active(n.href);
                    return (
                      <Link
                        key={n.href}
                        href={n.href}
                        onClick={() => setOpen(false)}
                        className={`relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors lg:py-1.5 ${on ? "bg-white/10 font-medium text-white before:absolute before:inset-y-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-[#6aabf1]" : "text-white/70 hover:bg-white/5 hover:text-white"}`}
                      >
                        <n.icon className={`h-4 w-4 ${on ? "text-[#84b9f3]" : "text-white/50"}`} aria-hidden />
                        <span className="flex-1">{n.label}</span>
                        {n.badge && alertCount > 0 && <span className="rounded-full bg-critical px-2 py-0.5 text-xs font-semibold text-white">{alertCount}</span>}
                      </Link>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </nav>
        <div className="border-t border-white/10 p-3">
          <div className="flex items-center gap-2.5 px-3 pb-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-xs font-semibold text-white">
              {user.name.split(" ").map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0 text-xs">
              <div className="truncate font-medium text-white">{user.name}</div>
              <div className="text-white/50">{isAdmin ? "Admin" : "Staff"}</div>
            </div>
          </div>
          <form action={logout}>
            <button className="flex w-full items-center gap-2 rounded-lg px-3 py-1.5 text-left text-sm text-white/60 hover:bg-white/5 hover:text-white">
              <LogOut className="h-4 w-4" aria-hidden /> Sign out
            </button>
          </form>
        </div>
      </aside>
    </>
  );
}
