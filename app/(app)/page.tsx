import { ArrowRight, Bell, Plus } from "lucide-react";
import Link from "next/link";
import SalesChart from "@/components/SalesChart";
import CategoryChart from "@/components/CategoryChart";
import { PageHeader, StatTile, StatusBadge, Tabs } from "@/components/ui";
import { getProductInsights } from "@/lib/inventory";
import { prisma } from "@/lib/prisma";
import { supplierBalances } from "@/lib/supplier-dues";
import { PERIOD_LABEL, salesByCategory, salesKpis, salesSeries, topProducts, type Period } from "@/lib/reports";
import { date, money, num } from "@/lib/format";

const PERIODS: Period[] = ["day", "month", "year"];

const TZ = process.env.APP_TIMEZONE || "Asia/Kolkata";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const sp = await searchParams;
  const period: Period = PERIODS.includes(sp.period as Period) ? (sp.period as Period) : "day";

  const [kpis, series, byCat, top, insights, [dues], supBal, [collected]] = await Promise.all([
    salesKpis(),
    salesSeries(period),
    salesByCategory(period),
    topProducts(period, 6),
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
  ]);
  const supplierDue = [...supBal.values()].reduce((a, b) => a + Math.max(0, b.due), 0);
  const suppliersOwed = [...supBal.values()].filter((b) => b.due > 0.009).length;

  const alerts = insights.filter((p) => p.status !== "ok");
  const out = insights.filter((p) => p.status === "out").length;
  const unitsInStock = insights.reduce((a, p) => a + p.stock, 0);
  const stockValue = insights.reduce((a, p) => a + p.stock * p.costPrice, 0);
  const sold30 = insights.reduce((a, p) => a + p.soldLast30, 0);
  const order = { out: 0, reorder: 1, soon: 2, ok: 3 };
  alerts.sort((a, b) => order[a.status] - order[b.status] || (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9));

  const tabs = PERIODS.map((p) => ({ key: p, label: p === "day" ? "Daily" : p === "month" ? "Monthly" : "Yearly", href: `/?period=${p}` }));

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={`Overview as of ${date(new Date())}`}
        actions={<Link href="/sales/new" className="btn-primary"><Plus className="h-4 w-4" /> New sale</Link>}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Sales today" value={money(kpis.day.revenue)} sub={`${num(kpis.day.orders)} invoices · ${num(kpis.day.units)} units`} />
        <StatTile label="Sales this month" value={money(kpis.month.revenue)} sub={`Profit ${money(kpis.month.profit)}`} />
        <StatTile label="Sales this year" value={money(kpis.year.revenue)} sub={`Profit ${money(kpis.year.profit)}`} />
        <StatTile
          label="Re-order alerts"
          value={num(alerts.length)}
          href="/alerts"
          sub={<span className={out ? "font-medium text-[#b42324]" : ""}>{out} out of stock</span>}
        />
        <StatTile label="Products" value={num(insights.length)} href="/products" sub="active items" />
        <StatTile label="Stock value (cost)" value={money(stockValue)} sub={`${num(unitsInStock)} units · ${num(sold30)} sold in 30 days`} />
        <StatTile label="Customer dues" value={money(dues.due)} href="/dues" sub={<>{num(Number(dues.customers))} customers{collected.amount > 0 ? <> · <span className="text-emerald-700">{money(collected.amount)} collected today</span></> : ""}</>} />
        <StatTile label="To pay suppliers" value={money(supplierDue)} href="/suppliers" sub={`${num(suppliersOwed)} supplier${suppliersOwed === 1 ? "" : "s"}`} />
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <section className="card p-4 lg:col-span-2">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold">Sales trend</h2>
              <p className="text-xs text-ink-2">{PERIOD_LABEL[period].series}</p>
            </div>
            <Tabs items={tabs} current={period} />
          </div>
          <SalesChart data={series} />
        </section>

        <section className="card p-4">
          <h2 className="font-semibold">Revenue by category</h2>
          <p className="mb-3 text-xs text-ink-2">{PERIOD_LABEL[period].now}</p>
          <CategoryChart data={byCat} />
        </section>
      </div>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <section className="card">
          <div className="flex items-center justify-between p-4 pb-2">
            <div>
              <h2 className="flex items-center gap-2 font-semibold"><Bell className="h-4 w-4 text-ink-2" /> Re-order soon</h2>
              <p className="text-xs text-ink-2">Based on the last 30 days of sales and supplier lead time</p>
            </div>
            <Link href="/alerts" className="inline-flex items-center gap-1 text-sm text-brand hover:underline">View all <ArrowRight className="h-3.5 w-3.5" /></Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-y border-black/5 bg-slate-50">
                <tr><th className="th">Product</th><th className="th text-right">Stock</th><th className="th">Runs out</th><th className="th">Status</th></tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {alerts.slice(0, 7).map((p) => (
                  <tr key={p.id}>
                    <td className="td"><div className="font-medium">{p.name}</div><div className="text-xs text-ink-2">{p.categoryName}</div></td>
                    <td className="td tabular text-right">{num(p.stock)} <span className="text-xs text-ink-2">{p.unit}</span></td>
                    <td className="td text-xs">{p.stock === 0 ? "Now" : p.daysLeft !== null ? `~${Math.max(1, Math.round(p.daysLeft))} days` : "—"}</td>
                    <td className="td"><StatusBadge status={p.status} /></td>
                  </tr>
                ))}
                {!alerts.length && <tr><td className="td text-center text-ink-2" colSpan={4}>All stock levels are healthy.</td></tr>}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <div className="p-4 pb-2">
            <h2 className="font-semibold">Top sellers</h2>
            <p className="text-xs text-ink-2">{PERIOD_LABEL[period].now}</p>
          </div>
          <table className="w-full">
            <thead className="border-y border-black/5 bg-slate-50">
              <tr><th className="th">#</th><th className="th">Product</th><th className="th text-right">Units</th><th className="th text-right">Revenue</th></tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {top.map((t, i) => (
                <tr key={t.id}>
                  <td className="td text-ink-2">{i + 1}</td>
                  <td className="td font-medium">{t.name}</td>
                  <td className="td tabular text-right">{num(t.units)}</td>
                  <td className="td tabular text-right">{money(t.revenue)}</td>
                </tr>
              ))}
              {!top.length && <tr><td className="td text-center text-ink-2" colSpan={4}>No sales yet in this period.</td></tr>}
            </tbody>
          </table>
        </section>
      </div>
    </>
  );
}
