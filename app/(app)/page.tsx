import { ArrowRight, Boxes, CalendarDays, Clock, CreditCard, IndianRupee, Package, Plus, Warehouse, type LucideIcon } from "lucide-react";
import Link from "next/link";
import DashboardChart from "@/components/DashboardChart";
import { StatusBadge, Tabs } from "@/components/ui";
import { getProductInsights } from "@/lib/inventory";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { supplierBalances } from "@/lib/supplier-dues";
import { PERIOD_LABEL, salesByCategory, salesKpis, salesSeries, topProducts, type Period } from "@/lib/reports";
import { compact, date, money, num } from "@/lib/format";

const PERIODS: Period[] = ["day", "week", "month", "year"];
const TZ = process.env.APP_TIMEZONE || "Asia/Kolkata";
const CAT_COLORS = ["#2563eb", "#14b8a6", "#f59e0b", "#8b5cf6", "#64748b", "#ec4899"];

function Kpi({ label, value, sub, icon: Icon, tone, href }: { label: string; value: string; sub?: React.ReactNode; icon: LucideIcon; tone: string; href?: string }) {
  const body = (
    <div className="card h-full p-3.5 transition hover:border-[#c9d8ec]">
      <div className="flex items-center gap-1.5">
        <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md ${tone}`}><Icon className="h-3.5 w-3.5" /></span>
        <span className="truncate text-xs font-medium text-ink-2" title={label}>{label}</span>
      </div>
      <div className="tabular mt-2 whitespace-nowrap text-lg font-semibold leading-tight 2xl:text-xl">{value}</div>
      {sub && <div className="mt-0.5 truncate text-[11px] text-ink-2">{sub}</div>}
    </div>
  );
  return href ? <Link href={href} className="block">{body}</Link> : body;
}

function Panel({ title, sub, link, children }: { title: string; sub?: string; link?: { href: string; label: string }; children: React.ReactNode }) {
  return (
    <section className="card flex flex-col">
      <div className="flex items-center justify-between gap-2 px-4 pb-2 pt-3.5">
        <div className="min-w-0">
          <h2 className="truncate text-[15px] font-semibold">{title}</h2>
          {sub && <p className="truncate text-xs text-ink-2">{sub}</p>}
        </div>
        {link && <Link href={link.href} className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-brand hover:underline">{link.label} <ArrowRight className="h-3 w-3" /></Link>}
      </div>
      {children}
    </section>
  );
}

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const sp = await searchParams;
  const period: Period = PERIODS.includes(sp.period as Period) ? (sp.period as Period) : "month";

  const [session, kpis, series, byCat, top, insights, [dues], supBal, [collected], recent] = await Promise.all([
    getSession(),
    salesKpis(),
    salesSeries(period),
    salesByCategory(period),
    topProducts(period, 5),
    getProductInsights(),
    prisma.$queryRaw<{ due: number; customers: bigint }[]>`
      SELECT COALESCE(SUM(total - returned - paid), 0)::float AS due,
             COUNT(DISTINCT COALESCE("customerPhone", lower("customerName"), id::text))::bigint AS customers
      FROM "Sale" WHERE total - returned - paid > 0.009`,
    supplierBalances(),
    prisma.$queryRaw<{ amount: number }[]>`
      SELECT COALESCE(SUM(p.amount), 0)::float AS amount FROM "Payment" p JOIN "Sale" s ON s.id = p."saleId"
      WHERE p.amount > 0 AND ((p."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date = ((now() AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date
        AND ((s."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date < ((now() AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date`,
    prisma.sale.findMany({ orderBy: { createdAt: "desc" }, take: 5, select: { id: true, invoiceNo: true, customerName: true, total: true, returned: true, paid: true, createdAt: true } }),
  ]);
  const supplierDue = [...supBal.values()].reduce((a, b) => a + Math.max(0, b.due), 0);
  const suppliersOwed = [...supBal.values()].filter((b) => b.due > 0.009).length;

  const alerts = insights.filter((p) => p.status !== "ok");
  const out = insights.filter((p) => p.status === "out").length;
  const stockValue = insights.reduce((a, p) => a + p.stock * p.costPrice, 0);
  const unitsInStock = insights.reduce((a, p) => a + p.stock, 0);
  const order = { out: 0, reorder: 1, soon: 2, ok: 3 };
  alerts.sort((a, b) => order[a.status] - order[b.status] || (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9));

  const periodRevenue = series.reduce((a, p) => a + p.revenue, 0);
  const periodProfit = series.reduce((a, p) => a + p.profit, 0);
  const catTotal = byCat.reduce((a, c) => a + c.revenue, 0);
  const tabs = PERIODS.map((p) => ({ key: p, label: p === "day" ? "Daily" : p === "week" ? "Weekly" : p === "month" ? "Monthly" : "Yearly", href: `/?period=${p}` }));
  const firstName = (session?.name ?? "").split(" ")[0];
  const today = new Date().toLocaleDateString("en-IN", { timeZone: TZ, weekday: "long", day: "numeric", month: "long", year: "numeric" });

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Welcome back{firstName ? `, ${firstName}` : ""}</h1>
          <p className="mt-0.5 flex items-center gap-1.5 text-sm text-ink-2"><CalendarDays className="h-3.5 w-3.5 text-brand" /> {today}</p>
        </div>
        <Link href="/sales/new" className="btn-primary"><Plus className="h-4 w-4" /> New sale</Link>
      </div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <Kpi label="Today's sales" value={money(kpis.day.revenue)} sub={`${num(kpis.day.orders)} bill${kpis.day.orders === 1 ? "" : "s"}`} icon={IndianRupee} tone="bg-blue-50 text-blue-600" href="/sales" />
        <Kpi label="Monthly sales" value={money(kpis.month.revenue)} sub={`Profit ${money(kpis.month.profit)}`} icon={CalendarDays} tone="bg-cyan-50 text-cyan-700" href="/reports" />
        <Kpi label="Stock value" value={money(stockValue)} sub={`${num(unitsInStock)} units at cost`} icon={Warehouse} tone="bg-indigo-50 text-indigo-600" href="/products" />
        <Kpi label="Customer outstanding" value={money(dues.due)} sub={collected.amount > 0 ? <span className="text-emerald-700">{money(collected.amount)} collected today</span> : `${num(Number(dues.customers))} customer${Number(dues.customers) === 1 ? "" : "s"}`} icon={Clock} tone="bg-amber-50 text-amber-600" href="/dues" />
        <Kpi label="Supplier payables" value={money(supplierDue)} sub={`${num(suppliersOwed)} supplier${suppliersOwed === 1 ? "" : "s"} to pay`} icon={CreditCard} tone="bg-rose-50 text-rose-600" href="/suppliers" />
        <Kpi label="Total products" value={num(insights.length)} sub={alerts.length ? <span className={out ? "text-red-700" : "text-amber-700"}>{alerts.length} need re-order</span> : "All well stocked"} icon={Package} tone="bg-slate-100 text-slate-600" href="/products" />
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <section className="card p-4 lg:col-span-2">
          <div className="mb-2 flex flex-wrap items-start justify-between gap-2">
            <div>
              <h2 className="text-[15px] font-semibold">Sales & gross profit</h2>
              <p className="text-xs text-ink-2">
                {PERIOD_LABEL[period].series}: <span className="font-medium text-ink">{money(periodRevenue)}</span> revenue · <span className="font-medium text-emerald-700">{money(periodProfit)}</span> profit
              </p>
            </div>
            <Tabs items={tabs} current={period} />
          </div>
          <DashboardChart data={series} />
          <div className="mt-1 flex gap-4 text-[11px] text-ink-2">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-[#3b82f6]" /> Revenue</span>
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded bg-[#14b8a6]" /> Gross profit</span>
          </div>
        </section>

        <Panel title="Sales by category" sub={PERIOD_LABEL[period].now}>
          <div className="space-y-3 px-4 pb-4 pt-1">
            {byCat.slice(0, 6).map((c, i) => {
              const pct = catTotal > 0 ? (c.revenue / catTotal) * 100 : 0;
              return (
                <div key={c.name}>
                  <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                    <span className="flex min-w-0 items-center gap-2"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: CAT_COLORS[i % CAT_COLORS.length] }} /><span className="truncate">{c.name}</span></span>
                    <span className="tabular shrink-0 text-xs text-ink-2"><span className="font-semibold text-ink">{compact(c.revenue)}</span> · {pct.toFixed(0)}%</span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full" style={{ width: `${pct}%`, background: CAT_COLORS[i % CAT_COLORS.length] }} /></div>
                </div>
              );
            })}
            {!byCat.length && <p className="py-8 text-center text-sm text-ink-2">No sales in this period yet.</p>}
          </div>
          {catTotal > 0 && (
            <div className="mt-auto flex items-center justify-between border-t border-black/5 px-4 py-3 text-sm">
              <span className="text-ink-2">Total {PERIOD_LABEL[period].now.toLowerCase()}</span>
              <span className="tabular font-semibold">{money(catTotal)}</span>
            </div>
          )}
        </Panel>
      </div>

      <div className="mt-3 grid gap-3 lg:grid-cols-3">
        <Panel title="Low stock alerts" sub={alerts.length ? `${alerts.length} product${alerts.length === 1 ? "" : "s"} · ${out} out of stock` : "Based on recent sales"} link={{ href: "/alerts", label: "View all" }}>
          <ul className="divide-y divide-black/5 border-t border-black/5">
            {alerts.slice(0, 5).map((p) => (
              <li key={p.id}>
                <Link href={`/stock?product=${p.id}`} className="flex items-center gap-3 px-4 py-2 hover:bg-slate-50">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{p.name}</div>
                    <div className="text-xs text-ink-2">{num(p.stock)} {p.unit} left · min {num(p.reorderLevel)}</div>
                  </div>
                  <StatusBadge status={p.status} />
                </Link>
              </li>
            ))}
            {!alerts.length && <li className="flex items-center gap-2 px-4 py-6 text-sm text-ink-2"><Boxes className="h-4 w-4 text-emerald-600" /> All stock levels are healthy.</li>}
          </ul>
        </Panel>

        <Panel title="Recent sales" sub="Latest bills" link={{ href: "/sales", label: "All sales" }}>
          <ul className="divide-y divide-black/5 border-t border-black/5">
            {recent.map((s) => {
              const due = Number(s.total) - Number(s.returned) - Number(s.paid);
              return (
                <li key={s.id}>
                  <Link href={`/sales/${s.id}`} className="flex items-center gap-3 px-4 py-2 hover:bg-slate-50">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium">{s.customerName ?? "Walk-in customer"}</div>
                      <div className="text-xs text-ink-2">{s.invoiceNo} · {date(s.createdAt)}</div>
                    </div>
                    <div className="text-right">
                      <div className="tabular text-sm font-semibold">{money(Number(s.total) - Number(s.returned))}</div>
                      {due > 0.009
                        ? <span className="text-[11px] font-medium text-amber-700">{money(due)} due</span>
                        : <span className="text-[11px] font-medium text-emerald-700">Paid</span>}
                    </div>
                  </Link>
                </li>
              );
            })}
            {!recent.length && <li className="px-4 py-6 text-center text-sm text-ink-2">No sales yet. <Link href="/sales/new" className="text-brand hover:underline">Make the first bill</Link></li>}
          </ul>
        </Panel>

        <Panel title="Top-selling products" sub={PERIOD_LABEL[period].now} link={{ href: "/reports", label: "Reports" }}>
          <ul className="divide-y divide-black/5 border-t border-black/5">
            {top.map((t, i) => (
              <li key={t.id} className="flex items-center gap-3 px-4 py-2">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-semibold text-ink-2">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium">{t.name}</div>
                  <div className="text-xs text-ink-2">{num(t.units)} sold</div>
                </div>
                <span className="tabular text-sm font-semibold">{money(t.revenue)}</span>
              </li>
            ))}
            {!top.length && <li className="px-4 py-6 text-center text-sm text-ink-2">No sales in this period yet.</li>}
          </ul>
        </Panel>
      </div>
    </>
  );
}
