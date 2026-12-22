import { Download } from "lucide-react";
import SalesChart from "@/components/SalesChart";
import { PageHeader, Tabs } from "@/components/ui";
import { PERIOD_LABEL, salesByCategory, salesSeries, topProducts, type Period } from "@/lib/reports";
import { money, num } from "@/lib/format";
import Pagination, { pageNumber, PER_PAGE } from "@/components/Pagination";

const PERIODS: Period[] = ["day", "week", "month", "year"];
const NAME: Record<Period, string> = { day: "Daily", week: "Weekly", month: "Monthly", year: "Yearly" };

export default async function Reports({ searchParams }: { searchParams: Promise<{ period?: string; page?: string }> }) {
  const sp = await searchParams;
  const period: Period = PERIODS.includes(sp.period as Period) ? (sp.period as Period) : "month";
  const [series, cats, top] = await Promise.all([salesSeries(period), salesByCategory(period), topProducts(period, 15)]);
  const tot = series.reduce((a, s) => ({ revenue: a.revenue + s.revenue, profit: a.profit + s.profit, orders: a.orders + s.orders, units: a.units + s.units }), { revenue: 0, profit: 0, orders: 0, units: 0 });
  const all = [...series].reverse();
  const page = pageNumber(sp.page);
  const rows = all.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <>
      <PageHeader
        title="Sales reports"
        subtitle={`${NAME[period]} sales – ${PERIOD_LABEL[period].series.toLowerCase()}`}
        actions={
          <>
            <Tabs items={PERIODS.map((p) => ({ key: p, label: NAME[p], href: `/reports?period=${p}` }))} current={period} />
            <a href={`/api/reports?period=${period}`} className="btn-ghost"><Download className="h-4 w-4" /> Export CSV</a>
          </>
        }
      />
      <section className="card mb-4 p-4"><SalesChart data={series} height={300} /></section>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <section className="card overflow-x-auto">
          <h2 className="p-4 pb-2 font-semibold">{NAME[period]} breakdown</h2>
          <table className="m-hide-2 m-hide-3 w-full md:min-w-[520px]">
            <thead className="border-y border-black/5 bg-slate-50">
              <tr><th className="th">{period === "day" ? "Date" : period === "month" ? "Month" : "Year"}</th><th className="th text-right">Invoices</th><th className="th text-right">Units</th><th className="th text-right">Revenue</th><th className="th text-right">Gross profit</th></tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {rows.map((r) => (
                <tr key={r.key}>
                  <td className="td">{r.label}</td>
                  <td className="td tabular text-right">{num(r.orders)}</td>
                  <td className="td tabular text-right">{num(r.units)}</td>
                  <td className="td tabular text-right">{money(r.revenue)}</td>
                  <td className="td tabular text-right">{money(r.profit)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot className="border-t border-black/10 font-semibold">
              <tr><td className="td">Total</td><td className="td tabular text-right">{num(tot.orders)}</td><td className="td tabular text-right">{num(tot.units)}</td><td className="td tabular text-right">{money(tot.revenue)}</td><td className="td tabular text-right">{money(tot.profit)}</td></tr>
            </tfoot>
          </table>
          <Pagination page={page} total={all.length} params={{ period }} />
        </section>
        <div className="space-y-4">
          <section className="card">
            <h2 className="p-4 pb-0 font-semibold">By category</h2>
            <p className="px-4 pb-2 text-xs text-ink-2">{PERIOD_LABEL[period].now}</p>
            <table className="w-full">
              <tbody className="divide-y divide-black/5">
                {cats.map((c) => (
                  <tr key={c.name}><td className="td">{c.name}</td><td className="td tabular text-right text-ink-2">{num(c.units)} units</td><td className="td tabular text-right">{money(c.revenue)}</td></tr>
                ))}
                {!cats.length && <tr><td className="td text-ink-2">No sales yet.</td></tr>}
              </tbody>
            </table>
          </section>
          <section className="card">
            <h2 className="p-4 pb-0 font-semibold">Top products</h2>
            <p className="px-4 pb-2 text-xs text-ink-2">{PERIOD_LABEL[period].now}</p>
            <table className="w-full">
              <tbody className="divide-y divide-black/5">
                {top.map((t) => (
                  <tr key={t.id}><td className="td">{t.name}</td><td className="td tabular text-right text-ink-2">{num(t.units)}</td><td className="td tabular text-right">{money(t.revenue)}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
      </div>
    </>
  );
}
