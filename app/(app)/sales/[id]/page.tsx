import { ArrowLeft, Ban, MessageCircle, Pencil, Plus } from "lucide-react";
import Notice from "@/components/Notice";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import PrintButton from "@/components/PrintButton";
import { deleteSale, updateSaleDetails } from "@/app/actions/sales";
import ConfirmButton from "@/components/ConfirmButton";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { waLink } from "@/lib/whatsapp";
import { dateTime, money, money2, num } from "@/lib/format";

export default async function SaleDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const id = Number((await params).id);
  const isNew = (await searchParams).new === "1";
  if (!id) notFound();
  const [sale, shop, session] = await Promise.all([
    prisma.sale.findUnique({ where: { id }, include: { items: { include: { product: true } } } }),
    getSettings(),
    getSession(),
  ]);
  if (!sale) notFound();

  const total = Number(sale.total);
  const tax = Number(sale.taxTotal);
  const discount = Number(sale.discount);
  const subtotal = Number(sale.subtotal) || total + discount;

  // GST summary by rate (intra-state: half CGST, half SGST)
  const byRate = new Map<number, { taxable: number; tax: number }>();
  for (const i of sale.items) {
    const r = Number(i.gstRate);
    const t = byRate.get(r) ?? { taxable: 0, tax: 0 };
    t.tax += Number(i.taxAmount);
    t.taxable += Number(i.lineTotal) - Number(i.taxAmount);
    byRate.set(r, t);
  }

  const upiQr = shop.upiId
    ? await QRCode.toDataURL(`upi://pay?pa=${encodeURIComponent(shop.upiId)}&pn=${encodeURIComponent(shop.shopName)}&am=${total.toFixed(2)}&cu=INR&tn=${encodeURIComponent(sale.invoiceNo)}`, { margin: 1, width: 132 })
    : null;

  const waText = [
    `*${shop.shopName}*`,
    `Invoice ${sale.invoiceNo} – ${dateTime(sale.createdAt)}`,
    "",
    ...sale.items.map((i) => `• ${i.product.name} × ${i.quantity} = ${money(Number(i.unitPrice) * i.quantity)}${i.serials ? ` (Serial: ${i.serials})` : ""}`),
    discount ? `Discount: −${money(discount)}` : "",
    `*Total: ${money(total)}* (${sale.paymentMode})`,
    "",
    shop.invoiceFooter,
  ].filter((l, idx, a) => l !== "" || a[idx - 1] !== "").join("\n");

  return (
    <div className="mx-auto max-w-3xl">
      {isNew && <Notice tone="success" className="mb-4 print:hidden">Sale saved and stock updated.</Notice>}
      <div className="mb-4 flex flex-wrap gap-2 print:hidden">
        <Link href="/sales" className="btn-ghost"><ArrowLeft className="h-4 w-4" /> All sales</Link>
        <Link href="/sales/new" className="btn-primary"><Plus className="h-4 w-4" /> Another sale</Link>
        <PrintButton />
        <a href={waLink(sale.customerPhone, waText)} target="_blank" rel="noopener noreferrer" className="btn-ghost"><MessageCircle className="h-4 w-4" /> Send on WhatsApp</a>
        {session?.role === "ADMIN" && (
          <form action={deleteSale} className="ml-auto">
            <input type="hidden" name="id" value={sale.id} />
            <ConfirmButton message="Cancel this bill? All its items will be put back into stock. This cannot be undone." className="btn-danger" title="Cancel sale">
              <Ban className="h-4 w-4" /> Cancel sale
            </ConfirmButton>
          </form>
        )}
      </div>
      {session?.role === "ADMIN" && (
        <details className="card mb-4 p-3 print:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-brand"><Pencil className="h-4 w-4" /> Edit customer &amp; payment</summary>
          <form action={updateSaleDetails} className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_140px_auto] sm:items-end">
            <input type="hidden" name="id" value={sale.id} />
            <div><label className="label">Customer name</label><input name="customerName" defaultValue={sale.customerName ?? ""} className="input" /></div>
            <div><label className="label">Phone</label><input name="customerPhone" defaultValue={sale.customerPhone ?? ""} className="input" /></div>
            <div>
              <label className="label">Payment</label>
              <select name="paymentMode" defaultValue={sale.paymentMode} className="input">
                {["Cash", "UPI", "Card", "Credit"].map((m) => <option key={m}>{m}</option>)}
              </select>
            </div>
            <button className="btn-primary">Save</button>
          </form>
        </details>
      )}
      <div className="card p-6 print:border-0 print:p-0 print:shadow-none">
        <div className="flex flex-wrap justify-between gap-4 border-b border-black/10 pb-4">
          <div>
            <div className="text-xl font-semibold">{shop.shopName}</div>
            {shop.address && <div className="max-w-xs text-xs text-ink-2">{shop.address}</div>}
            <div className="text-xs text-ink-2">{[shop.phone, shop.email].filter(Boolean).join(" · ")}</div>
            {shop.gstin && <div className="mt-1 text-xs"><b>GSTIN:</b> {shop.gstin}</div>}
          </div>
          <div className="text-right text-sm">
            <div className="text-xs font-semibold uppercase tracking-wide text-ink-2">{shop.gstin ? "Tax invoice" : "Bill of sale"}</div>
            <div className="font-semibold">{sale.invoiceNo}</div>
            <div className="text-ink-2">{dateTime(sale.createdAt)}</div>
            {sale.createdBy && <div className="text-xs text-ink-2">Billed by {sale.createdBy}</div>}
          </div>
        </div>
        <div className="mt-3 text-sm">
          <span className="text-ink-2">Customer: </span>{sale.customerName ?? "Walk-in"}{sale.customerPhone ? ` · ${sale.customerPhone}` : ""}
          <span className="ml-4 text-ink-2">Payment: </span>{sale.paymentMode}
        </div>
        <table className="mt-3 w-full">
          <thead className="border-y border-black/10">
            <tr><th className="th">Item</th><th className="th">HSN</th><th className="th text-right">Qty</th><th className="th text-right">Rate</th><th className="th text-right">GST</th><th className="th text-right">Amount</th></tr>
          </thead>
          <tbody className="divide-y divide-black/5">
            {sale.items.map((i) => (
              <tr key={i.id}>
                <td className="td">
                  {i.product.name}
                  <div className="text-xs text-ink-2">{i.product.sku}</div>
                  {i.serials && <div className="text-xs">Serial no: <span className="font-mono">{i.serials}</span></div>}
                </td>
                <td className="td text-xs text-ink-2">{i.product.hsn ?? "—"}</td>
                <td className="td tabular text-right">{num(i.quantity)} {i.product.unit}</td>
                <td className="td tabular text-right">{money2(Number(i.unitPrice))}</td>
                <td className="td tabular text-right text-xs">{Number(i.gstRate)}%</td>
                <td className="td tabular text-right">{money2(Number(i.unitPrice) * i.quantity)}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-4 flex flex-wrap items-end justify-between gap-6">
          <div className="text-xs">
            {tax > 0 && (
              <table className="tabular">
                <thead><tr className="text-ink-2"><th className="pr-4 text-left font-medium">GST</th><th className="pr-4 text-right font-medium">Taxable</th><th className="pr-4 text-right font-medium">CGST</th><th className="text-right font-medium">SGST</th></tr></thead>
                <tbody>
                  {[...byRate.entries()].filter(([r]) => r > 0).map(([r, v]) => (
                    <tr key={r}><td className="pr-4">{r}%</td><td className="pr-4 text-right">{money2(v.taxable)}</td><td className="pr-4 text-right">{money2(v.tax / 2)}</td><td className="text-right">{money2(v.tax / 2)}</td></tr>
                  ))}
                </tbody>
              </table>
            )}
            {upiQr && (
              <div className="mt-3 flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={upiQr} alt="UPI payment QR code" width={96} height={96} />
                <div className="text-ink-2">Scan to pay with any UPI app<br /><span className="font-mono text-ink">{shop.upiId}</span></div>
              </div>
            )}
          </div>
          <div className="tabular w-64 space-y-1 text-sm">
            <div className="flex justify-between"><span className="text-ink-2">Subtotal</span><span>{money2(subtotal)}</span></div>
            {discount > 0 && <div className="flex justify-between"><span className="text-ink-2">Discount</span><span>−{money2(discount)}</span></div>}
            <div className="flex justify-between"><span className="text-ink-2">GST included</span><span>{money2(tax)}</span></div>
            <div className="flex justify-between border-t border-black/10 pt-1 text-lg font-semibold"><span>Total</span><span>{money2(total)}</span></div>
          </div>
        </div>
        <p className="mt-6 whitespace-pre-line text-center text-xs text-ink-2">{shop.invoiceFooter}</p>
      </div>
    </div>
  );
}
