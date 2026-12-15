"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell, Boxes, ClipboardList, Factory, FolderTree, KeyRound, LayoutDashboard, LineChart, LogOut, Menu,
  Package, FileText, ReceiptText, Settings, Truck, Users, Wallet, X, HandCoins, CalendarCheck, Home, MoreHorizontal, Plus, type LucideIcon,
} from "lucide-react";
import { logout } from "@/app/actions/auth";
import type { AlertItem } from "@/lib/cache";

type Item = { href: string; label: string; icon: LucideIcon; badge?: boolean; admin?: boolean };
const NAV: { title?: string; items: Item[] }[] = [
  {
    items: [
      { href: "/", label: "Dashboard", icon: LayoutDashboard, admin: true },
      { href: "/sales/new", label: "New Sale", icon: ReceiptText },
      { href: "/sales", label: "Sales", icon: Wallet },
      { href: "/quotations", label: "Quotations", icon: FileText },
      { href: "/dues", label: "Udhaar (Dues)", icon: HandCoins },
      { href: "/closing", label: "Daily Closing", icon: CalendarCheck },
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
      { href: "/suppliers", label: "Suppliers & Dues", icon: Factory, admin: true },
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

const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  out: { label: "Out of stock", cls: "bg-red-50 text-red-700" },
  reorder: { label: "Order now", cls: "bg-orange-50 text-orange-700" },
  soon: { label: "Order soon", cls: "bg-amber-50 text-amber-700" },
};

export default function Sidebar({ alertCount, alertList, shop, user }: { alertCount: number; alertList: AlertItem[]; shop: string; user: { name: string; role: string } }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [bell, setBell] = useState(false);
  const isAdmin = user.role === "ADMIN";
  const active = (href: string) =>
    href === "/" ? path === "/" : href === "/sales" ? path === "/sales" || /^\/sales\/\d+/.test(path) : path.startsWith(href);

  return (
    <>
      <div className="safe-top sticky top-0 z-30 bg-[#0b1f3a] print:hidden lg:hidden"><div className="relative flex items-center justify-between px-3 py-2.5 text-white shadow-sm">
        <button onClick={() => setOpen(true)} className="rounded-lg p-2 hover:bg-white/10" aria-label="Open menu"><Menu className="h-5 w-5" /></button>
        <span className="truncate px-2 font-semibold">{shop}</span>
        <button onClick={() => setBell((v) => !v)} className="relative rounded-lg p-2 text-white/90 hover:bg-white/10" aria-label={`${alertCount} stock alerts`} aria-expanded={bell}>
          <Bell className="h-5 w-5" />
          {alertCount > 0 && <span className="absolute -right-1 -top-0.5 rounded-full bg-critical px-1.5 text-[10px] font-bold text-white">{alertCount}</span>}
        </button>
        {bell && (
          <>
            <div className="fixed inset-0 z-30" onClick={() => setBell(false)} />
            <div className="absolute right-2 top-full z-40 mt-2 w-[min(22rem,calc(100vw-1rem))] overflow-hidden rounded-xl bg-white text-ink shadow-2xl ring-1 ring-black/10">
              <div className="flex items-center justify-between border-b border-black/5 px-4 py-3">
                <div>
                  <div className="font-semibold">Stock alerts</div>
                  <div className="text-xs text-ink-2">{alertCount ? `${alertCount} products need attention` : "Everything is well stocked"}</div>
                </div>
                <button onClick={() => setBell(false)} className="rounded-md p-1 text-ink-2 hover:bg-slate-100" aria-label="Close"><X className="h-4 w-4" /></button>
              </div>
              <ul className="max-h-[60vh] divide-y divide-black/5 overflow-y-auto">
                {alertList.map((a) => {
                  const st = STATUS_STYLE[a.status] ?? STATUS_STYLE.soon;
                  return (
                    <li key={a.id}>
                      <Link href={`/stock?product=${a.id}`} onClick={() => setBell(false)} className="flex items-center gap-3 px-4 py-3 hover:bg-slate-50">
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-sm font-medium">{a.name}</div>
                          <div className="text-xs text-ink-2">
                            {a.stock === 0 ? "No stock left" : `${a.stock} ${a.unit} left${a.daysLeft !== null ? ` · ~${Math.max(1, Math.round(a.daysLeft))} days` : ""}`}
                          </div>
                        </div>
                        <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-medium ${st.cls}`}>{st.label}</span>
                      </Link>
                    </li>
                  );
                })}
                {!alertList.length && <li className="px-4 py-6 text-center text-sm text-ink-2">No alerts right now.</li>}
              </ul>
              <Link href="/alerts" onClick={() => setBell(false)} className="block border-t border-black/5 bg-slate-50 px-4 py-2.5 text-center text-sm font-medium text-brand hover:bg-slate-100">
                View all re-order alerts
              </Link>
            </div>
          </>
        )}
      </div></div>
      {/* Phone: app-style bottom tab bar */}
      <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-black/10 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden lg:hidden" aria-label="Main">
        <div className="grid grid-cols-5">
          {(isAdmin
            ? [{ href: "/", label: "Home", icon: Home }, { href: "/sales", label: "Sales", icon: Wallet }]
            : [{ href: "/sales", label: "Sales", icon: Wallet }, { href: "/products", label: "Products", icon: Package }]
          ).map((t) => <Tab key={t.href} {...t} on={active(t.href)} />)}
          <Link href="/sales/new" className="flex flex-col items-center justify-center py-1.5" aria-label="New sale">
            <span className={`-mt-5 flex h-12 w-12 items-center justify-center rounded-full bg-brand text-white shadow-lg ring-4 ring-white ${path === "/sales/new" ? "bg-[#1b64be]" : ""}`}><Plus className="h-6 w-6" /></span>
            <span className={`mt-0.5 text-[10px] ${path === "/sales/new" ? "font-semibold text-brand" : "text-ink-2"}`}>New sale</span>
          </Link>
          <Tab href="/dues" label="Udhaar" icon={HandCoins} on={active("/dues")} />
          <button onClick={() => setOpen(true)} className="flex flex-col items-center justify-center gap-0.5 py-2 text-ink-2" aria-label="More">
            <MoreHorizontal className="h-5 w-5" /><span className="text-[10px]">More</span>
          </button>
        </div>
      </nav>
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

function Tab({ href, label, icon: Icon, on }: { href: string; label: string; icon: LucideIcon; on: boolean }) {
  return (
    <Link href={href} className={`flex flex-col items-center justify-center gap-0.5 py-2 ${on ? "text-brand" : "text-ink-2"}`} aria-current={on ? "page" : undefined}>
      <Icon className="h-5 w-5" strokeWidth={on ? 2.4 : 2} />
      <span className={`text-[10px] ${on ? "font-semibold" : ""}`}>{label}</span>
    </Link>
  );
}
