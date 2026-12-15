import Link from "next/link";
import CashCloseForm from "@/components/CashCloseForm";
import { Banknote, ChevronLeft, ChevronRight, CreditCard, HandCoins, Smartphone } from "lucide-react";
import { PageHeader } from "@/components/ui";
import PrintButton from "@/components/PrintButton";
import { prisma } from "@/lib/prisma";
import { getSettingsCached } from "@/lib/cache";
import { money, num } from "@/lib/format";

const TZ = process.env.APP_TIMEZONE || "Asia/Kolkata";
const localDay = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: TZ }).format(d); // YYYY-MM-DD
const shift = (day: string, n: number) => {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const time = (d: Date) => new Intl.DateTimeFormat("en-IN", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d);

export default async function Closing({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  const sp = await searchParams;
  const today = localDay(new Date());
  const day = /^\d{4}-\d{2}-\d{2}$/.test(sp.date ?? "") ? sp.date! : today;

  const [bills, allPayments, supPay, shop, cash] = await Promise.all([
    prisma.$queryRaw<{ id: number; invoiceNo: string; customerName: string | null; total: number; paid: number; discount: number; tax: number; createdAt: Date }[]>`
      SELECT id, "invoiceNo", "customerName", (total - returned)::float AS total, paid::float, discount::float, "taxTotal"::float AS tax, "createdAt"
      FROM "Sale" WHERE (("createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date = ${day}::date ORDER BY "createdAt"`,
    prisma.$queryRaw<{ id: number; amount: number; mode: string; saleId: number; invoiceNo: string; customerName: string | null; billDay: string; createdAt: Date }[]>`
      SELECT p.id, p.amount::float, p.mode, p."saleId", s."invoiceNo", s."customerName",
             to_char(((s."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date, 'YYYY-MM-DD') AS "billDay", p."createdAt"
      FROM "Payment" p JOIN "Sale" s ON s.id = p."saleId"
      WHERE ((p."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date = ${day}::date ORDER BY p."createdAt"`,
    prisma.$queryRaw<{ id: number; amount: number; mode: string; supplierId: number; name: string; note: string | null; createdAt: Date }[]>`
      SELECT p.id, p.amount::float, p.mode, p."supplierId", s.name, p.note, p."createdAt"
      FROM "SupplierPayment" p JOIN "Supplier" s ON s.id = p."supplierId"
      WHERE ((p."createdAt" AT TIME ZONE 'UTC') AT TIME ZONE ${TZ})::date = ${day}::date ORDER BY p."createdAt"`,
    getSettingsCached(),
    prisma.cashClose.findUnique({ where: { day } }),
  ]);
  const payments = allPayments.filter((p) => p.amount > 0);
  const refunds = allPayments.filter((p) => p.amount < 0);
  const out = [
    ...refunds.map((p) => ({ key: `r${p.id}`, href: `/sales/${p.saleId}`, who: p.customerName ?? "Walk-in", what: `Refund · ${p.invoiceNo}`, mode: p.mode, amount: -p.amount, at: p.createdAt })),
    ...supPay.map((p) => ({ key: `s${p.id}`, href: `/suppliers/${p.supplierId}`, who: p.name, what: "Paid to supplier", mode: p.mode, amount: p.amount, at: p.createdAt })),
  ].sort((a, b) => +a.at - +b.at);
  const outByMode = (m: string) => out.filter((o) => o.mode === m).reduce((a, o) => a + o.amount, 0);
  const totalOut = out.reduce((a, o) => a + o.amount, 0);

  const sales = bills.reduce((a, b) => a + b.total, 0);
  const discount = bills.reduce((a, b) => a + b.discount, 0);
  const gst = bills.reduce((a, b) => a + b.tax, 0);
  const byMode = (m: string) => payments.filter((p) => p.mode === m).reduce((a, p) => a + p.amount, 0);
  const collected = payments.reduce((a, p) => a + p.amount, 0);
  const fromToday = payments.filter((p) => p.billDay === day).reduce((a, p) => a + p.amount, 0);
  const oldDues = payments.filter((p) => p.billDay !== day);
  const udhaarGiven = Math.max(0, sales - fromToday);

  const modes = [
    { label: "Cash", icon: Banknote, value: byMode("Cash"), out: outByMode("Cash"), note: "Net should be in the cash drawer" },
    { label: "UPI", icon: Smartphone, value: byMode("UPI"), out: outByMode("UPI"), note: "Check in bank / UPI app" },
    { label: "Card", icon: CreditCard, value: byMode("Card"), out: outByMode("Card"), note: "Card machine settlement" },
  ];

  return (
    <div className="mx-auto max-w-4xl">
      <PageHeader
        title="Daily closing"
        subtitle={`${new Intl.DateTimeFormat("en-IN", { timeZone: "UTC", weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(`${day}T12:00:00Z`))} · ${shop.shopName}`}
        actions={<PrintButton fileName={`Closing-${day}`} />}
      />
      <div className="mb-4 flex items-center gap-2 print:hidden">
        <Link href={`/closing?date=${shift(day, -1)}`} className="btn-ghost px-2.5" aria-label="Previous day"><ChevronLeft className="h-4 w-4" /></Link>
        <form className="flex flex-1 gap-2">
          <input type="date" name="date" defaultValue={day} max={today} className="input flex-1" aria-label="Date" />
          <button className="btn-ghost">Show</button>
        </form>
        {day < today && <Link href={`/closing?date=${shift(day, 1)}`} className="btn-ghost px-2.5" aria-label="Next day"><ChevronRight className="h-4 w-4" /></Link>}
      </div>

      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div className="card p-4"><div className="text-xs font-medium uppercase tracking-wide text-ink-2">Sales</div><div className="tabular mt-1 text-2xl font-semibold">{money(sales)}</div><div className="text-xs text-ink-2">{num(bills.length)} bills</div></div>
        <div className="card p-4"><div className="text-xs font-medium uppercase tracking-wide text-ink-2">Money received</div><div className="tabular mt-1 text-2xl font-semibold text-emerald-700">{money(collected)}</div><div className="text-xs text-ink-2">{num(payments.length)} payments</div></div>
        <div className="card p-4"><div className="text-xs font-medium uppercase tracking-wide text-ink-2">Credit given</div><div className="tabular mt-1 text-2xl font-semibold text-[#b42324]">{money(udhaarGiven)}</div><div className="text-xs text-ink-2">from today&apos;s bills</div></div>
        <div className="card p-4"><div className="text-xs font-medium uppercase tracking-wide text-ink-2">Old dues collected</div><div className="tabular mt-1 text-2xl font-semibold">{money(collected - fromToday)}</div><div className="text-xs text-ink-2">{num(oldDues.length)} payments</div></div>
      </div>

      <CashCloseForm
        key={day}
        day={day}
        cashIn={byMode("Cash")}
        cashOut={outByMode("Cash")}
        opening={Number(cash?.opening ?? 0)}
        counted={cash?.counted == null ? null : Number(cash.counted)}
        note={cash?.note ?? null}
        by={cash?.updatedBy ?? null}
      />
      <div className="card mb-4 p-4">
        <h2 className="mb-3 font-semibold">Money received by payment type</h2>
        <div className="grid gap-3 sm:grid-cols-3">
          {modes.map((m) => (
            <div key={m.label} className="flex items-center gap-3 rounded-lg border border-black/10 p-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-brand"><m.icon className="h-5 w-5" /></span>
              <div className="min-w-0">
                <div className="text-sm text-ink-2">{m.label}</div>
                <div className="tabular text-lg font-semibold">{money(m.value - m.out)}</div>
                {m.out > 0 && <div className="tabular text-[11px] text-ink-2">In {money(m.value)} · out {money(m.out)}</div>}
                <div className="text-[11px] text-ink-2">{m.note}</div>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-3 flex flex-wrap justify-between gap-2 border-t border-black/5 pt-3 text-sm text-ink-2">
          <span>Discount given: <b className="tabular text-ink">{money(discount)}</b></span>
          <span>GST in sales: <b className="tabular text-ink">{money(gst)}</b></span>
          <span>Paid out: <b className="tabular text-ink">{money(totalOut)}</b></span>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card">
          <h2 className="p-4 pb-2 font-semibold">Bills ({num(bills.length)})</h2>
          <ul className="divide-y divide-black/5 text-sm">
            {bills.map((b) => (
              <li key={b.id}>
                <Link href={`/sales/${b.id}`} className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-slate-50">
                  <span className="min-w-0 truncate"><span className="font-medium">{b.customerName ?? "Walk-in"}</span> <span className="text-xs text-ink-2">{b.invoiceNo} · {time(b.createdAt)}</span></span>
                  <span className="shrink-0 text-right">
                    <span className="tabular font-medium">{money(b.total)}</span>
                    {b.total - b.paid > 0.009 && <span className="block text-[11px] text-[#b42324]">{money(b.total - b.paid)} due</span>}
                  </span>
                </Link>
              </li>
            ))}
            {!bills.length && <li className="px-4 py-6 text-center text-ink-2">No bills on this day.</li>}
          </ul>
        </div>
        <div className="card">
          <h2 className="flex items-center gap-2 p-4 pb-2 font-semibold"><HandCoins className="h-4 w-4 text-brand" /> Old dues received ({num(oldDues.length)})</h2>
          <ul className="divide-y divide-black/5 text-sm">
            {oldDues.map((p) => (
              <li key={p.id}>
                <Link href={`/sales/${p.saleId}`} className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-slate-50">
                  <span className="min-w-0 truncate"><span className="font-medium">{p.customerName ?? "Walk-in"}</span> <span className="text-xs text-ink-2">{p.invoiceNo} · {p.mode} · {time(p.createdAt)}</span></span>
                  <span className="tabular shrink-0 font-medium text-emerald-700">+{money(p.amount)}</span>
                </Link>
              </li>
            ))}
            {!oldDues.length && <li className="px-4 py-6 text-center text-ink-2">No old dues received on this day.</li>}
          </ul>
        </div>
        <div className="card md:col-span-2">
          <h2 className="p-4 pb-2 font-semibold">Money paid out ({num(out.length)})</h2>
          <ul className="divide-y divide-black/5 text-sm">
            {out.map((o) => (
              <li key={o.key}>
                <Link href={o.href} className="flex items-center justify-between gap-2 px-4 py-2.5 hover:bg-slate-50">
                  <span className="min-w-0 truncate"><span className="font-medium">{o.who}</span> <span className="text-xs text-ink-2">{o.what} · {o.mode} · {time(o.at)}</span></span>
                  <span className="tabular shrink-0 font-medium text-[#b42324]">−{money(o.amount)}</span>
                </Link>
              </li>
            ))}
            {!out.length && <li className="px-4 py-6 text-center text-ink-2">No refunds or supplier payments on this day.</li>}
          </ul>
        </div>
      </div>
    </div>
  );
}
