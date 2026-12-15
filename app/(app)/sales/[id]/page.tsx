import SaleEditForm from "@/components/SaleEditForm";
import { ArrowLeft, Ban, MessageCircle, Pencil, Plus } from "lucide-react";
import Notice from "@/components/Notice";
import Link from "next/link";
import { notFound } from "next/navigation";
import QRCode from "qrcode";
import PrintButton from "@/components/PrintButton";
import { deletePayment, deleteSale } from "@/app/actions/sales";
import PaymentForm from "@/components/PaymentForm";
import ConfirmButton from "@/components/ConfirmButton";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { waLink } from "@/lib/whatsapp";
import { dateTime, money, money2, num } from "@/lib/format";
import { rupeesInWords } from "@/lib/words";

export default async function SaleDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const id = Number((await params).id);
  const isNew = (await searchParams).new === "1";
  if (!id) notFound();
  const [sale, shop, session] = await Promise.all([
    prisma.sale.findUnique({ where: { id }, include: { items: { include: { product: true } }, payments: { orderBy: { createdAt: "asc" } } } }),
    getSettings(),
    getSession(),
  ]);
  if (!sale) notFound();

  const total = Number(sale.total);
  const tax = Number(sale.taxTotal);
  const discount = Number(sale.discount);
  const subtotal = Number(sale.subtotal) || total + discount;
  const paid = Number(sale.paid);
  const due = Math.round((total - paid) * 100) / 100;
  const payStatus = due <= 0 ? { label: "Paid", cls: "bg-emerald-50 text-emerald-700" } : paid > 0 ? { label: "Partly paid", cls: "bg-amber-50 text-amber-800" } : { label: "Unpaid (udhaar)", cls: "bg-red-50 text-red-700" };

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
    due > 0 ? `Paid: ${money(paid)}\n*Balance due: ${money(due)}*` : "",
    "",
    shop.invoiceFooter,
  ].filter((l, idx, a) => l !== "" || a[idx - 1] !== "").join("\n");

  return (
    <div className="mx-auto max-w-4xl">
      {isNew && <Notice tone="success" className="mb-4 print:hidden">Sale saved and stock updated.</Notice>}
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <Link href="/sales" className="btn-ghost"><ArrowLeft className="h-4 w-4" /> All sales</Link>
        <Link href="/sales/new" className="btn-primary"><Plus className="h-4 w-4" /> Another sale</Link>
        <PrintButton fileName={sale.invoiceNo} />
        <PrintButton fileName={sale.invoiceNo} pdf />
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
      {due > 0 && (
        <div className="card mb-4 border-amber-200 p-4 print:hidden">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-semibold">Receive udhaar payment</div>
              <div className="text-xs text-ink-2">Paid {money2(paid)} of {money2(total)}</div>
            </div>
            <div className="text-right"><div className="text-xs text-ink-2">Balance due</div><div className="tabular text-xl font-semibold text-amber-800">{money2(due)}</div></div>
          </div>
          <PaymentForm saleId={sale.id} due={due} />
        </div>
      )}
      {sale.payments.length > 0 && (sale.payments.length > 1 || due > 0) && (
        <details className="card mb-4 p-3 print:hidden" open={due > 0}>
          <summary className="cursor-pointer list-none text-sm font-medium">Payment history ({sale.payments.length})</summary>
          <ul className="mt-2 divide-y divide-black/5 text-sm">
            {sale.payments.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 py-2">
                <span><span className="tabular font-medium">{money2(Number(p.amount))}</span> <span className="text-xs text-ink-2">{p.mode} · {dateTime(p.createdAt)}{p.createdBy ? ` · ${p.createdBy}` : ""}{p.note ? ` · ${p.note}` : ""}</span></span>
                {session?.role === "ADMIN" && (
                  <form action={deletePayment}>
                    <input type="hidden" name="id" value={p.id} />
                    <ConfirmButton message="Delete this payment? The amount will be added back to the balance due." className="text-xs text-red-600 hover:underline">Delete</ConfirmButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
      {session?.role === "ADMIN" && (
        <details className="card mb-4 p-3 print:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-brand"><Pencil className="h-4 w-4" /> Edit customer &amp; payment</summary>
          <SaleEditForm sale={{ id: sale.id, customerName: sale.customerName, customerPhone: sale.customerPhone, paymentMode: sale.paymentMode }} />
        </details>
      )}
      <div className="card overflow-hidden print:rounded-none print:border-0 print:shadow-none [print-color-adjust:exact]">
        {/* Header band */}
        <div className="flex flex-wrap items-start justify-between gap-4 bg-[#0b1f3a] px-6 py-5 text-white sm:px-8">
          <div>
            <div className="text-2xl font-semibold tracking-tight">{shop.shopName}</div>
            {shop.address && <div className="mt-1 max-w-sm text-xs text-white/70">{shop.address}</div>}
            <div className="text-xs text-white/70">{[shop.phone, shop.email].filter(Boolean).join(" · ")}</div>
            {shop.gstin && <div className="mt-1 text-xs text-white/90">GSTIN: <span className="font-medium">{shop.gstin}</span></div>}
          </div>
          <div className="text-right">
            <div className="text-xl font-semibold uppercase tracking-[0.2em]">{shop.gstin ? "Tax Invoice" : "Invoice"}</div>
            <div className="mt-1 text-xs text-white/70">Original for recipient</div>
          </div>
        </div>

        <div className="px-6 py-6 sm:px-8">
          {/* Meta + bill to */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-black/10 p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-2">Bill to</div>
              <div className="mt-1 text-base font-semibold">{sale.customerName ?? "Walk-in customer"}</div>
              {sale.customerPhone && <div className="text-sm text-ink-2">{sale.customerPhone}</div>}
            </div>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-black/10 p-4 text-sm">
              <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-2">Invoice no.</dt><dd className="font-semibold">{sale.invoiceNo}</dd></div>
              <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-2">Date</dt><dd>{dateTime(sale.createdAt)}</dd></div>
              <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-2">Payment</dt><dd><span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${payStatus.cls}`}>{payStatus.label}</span> <span className="text-xs text-ink-2">{sale.paymentMode !== "Credit" ? sale.paymentMode : ""}</span></dd></div>
              <div><dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-2">Billed by</dt><dd>{sale.createdBy ?? "—"}</dd></div>
            </dl>
          </div>

          {/* Items */}
          <div className="mt-6 overflow-x-auto rounded-lg border border-black/10">
            <table className="m-hide-1 m-hide-3 m-hide-6 w-full text-[13px] sm:text-sm md:min-w-[560px]">
              <thead className="bg-slate-100 text-left text-[11px] uppercase tracking-wide text-ink-2">
                <tr>
                  <th className="px-2 sm:px-3 py-2.5 font-semibold">#</th>
                  <th className="px-2 sm:px-3 py-2.5 font-semibold">Item description</th>
                  <th className="px-2 sm:px-3 py-2.5 font-semibold">HSN</th>
                  <th className="px-2 sm:px-3 py-2.5 text-right font-semibold">Qty</th>
                  <th className="px-2 sm:px-3 py-2.5 text-right font-semibold">Rate</th>
                  <th className="px-2 sm:px-3 py-2.5 text-right font-semibold">GST</th>
                  <th className="px-2 sm:px-3 py-2.5 text-right font-semibold">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-black/5">
                {sale.items.map((i, idx) => (
                  <tr key={i.id} className="align-top">
                    <td className="px-2 sm:px-3 py-3 text-ink-2">{idx + 1}</td>
                    <td className="px-2 sm:px-3 py-3">
                      <div className="font-medium">{i.product.name}</div>
                      <div className="text-xs text-ink-2">{i.product.sku}</div>
                      {i.serials && <div className="text-xs">Serial no: <span className="font-mono">{i.serials}</span></div>}
                    </td>
                    <td className="px-2 sm:px-3 py-3 text-ink-2">{i.product.hsn ?? "—"}</td>
                    <td className="tabular px-2 sm:px-3 py-3 text-right">{num(i.quantity)} <span className="text-xs text-ink-2">{i.product.unit}</span></td>
                    <td className="tabular px-2 sm:px-3 py-3 text-right">{money2(Number(i.unitPrice))}</td>
                    <td className="tabular px-2 sm:px-3 py-3 text-right">{Number(i.gstRate)}%</td>
                    <td className="tabular px-2 sm:px-3 py-3 text-right font-medium">{money2(Number(i.unitPrice) * i.quantity)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Summary */}
          <div className="mt-6 grid gap-6 md:grid-cols-[1fr_280px]">
            <div className="space-y-4">
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-2">Amount in words</div>
                <div className="mt-0.5 text-sm font-medium">{rupeesInWords(total)}</div>
              </div>
              {tax > 0 && (
                <div className="overflow-x-auto rounded-lg border border-black/10">
                  <table className="tabular w-full text-xs">
                    <thead className="bg-slate-50 text-ink-2">
                      <tr><th className="px-3 py-2 text-left font-semibold">GST rate</th><th className="px-3 py-2 text-right font-semibold">Taxable value</th><th className="px-3 py-2 text-right font-semibold">CGST</th><th className="px-3 py-2 text-right font-semibold">SGST</th></tr>
                    </thead>
                    <tbody className="divide-y divide-black/5">
                      {[...byRate.entries()].filter(([r]) => r > 0).map(([r, v]) => (
                        <tr key={r}><td className="px-3 py-2">{r}%</td><td className="px-3 py-2 text-right">{money2(v.taxable)}</td><td className="px-3 py-2 text-right">{money2(v.tax / 2)}</td><td className="px-3 py-2 text-right">{money2(v.tax / 2)}</td></tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {upiQr && (
                <div className="flex items-center gap-4 rounded-lg border border-dashed border-black/15 p-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={upiQr} alt="UPI payment QR code" width={88} height={88} />
                  <div className="text-xs">
                    <div className="font-semibold">Scan &amp; pay with any UPI app</div>
                    <div className="mt-0.5 font-mono text-ink-2">{shop.upiId}</div>
                    <div className="mt-1 text-ink-2">Amount {money2(total)} is filled in automatically</div>
                  </div>
                </div>
              )}
            </div>
            <div className="tabular h-fit overflow-hidden rounded-lg border border-black/10 text-sm">
              <div className="space-y-2 p-4">
                <div className="flex justify-between"><span className="text-ink-2">Subtotal</span><span>{money2(subtotal)}</span></div>
                {discount > 0 && <div className="flex justify-between"><span className="text-ink-2">Discount</span><span className="text-emerald-700">−{money2(discount)}</span></div>}
                <div className="flex justify-between"><span className="text-ink-2">GST included</span><span>{money2(tax)}</span></div>
              </div>
              <div className="flex items-center justify-between bg-[#0b1f3a] px-4 py-3 text-white">
                <span className="font-medium">Total</span><span className="text-xl font-semibold">{money2(total)}</span>
              </div>
              {due > 0 && (
                <div className="space-y-1.5 p-4">
                  <div className="flex justify-between"><span className="text-ink-2">Paid</span><span>{money2(paid)}</span></div>
                  <div className="flex justify-between font-semibold text-[#b42324]"><span>Balance due</span><span>{money2(due)}</span></div>
                </div>
              )}
            </div>
          </div>

          {/* Footer */}
          <div className="mt-8 flex flex-wrap items-end justify-between gap-6 border-t border-black/10 pt-5">
            <div className="max-w-md whitespace-pre-line text-xs text-ink-2">
              <div className="mb-1 font-semibold text-ink">Terms &amp; conditions</div>
              {shop.invoiceFooter}
            </div>
            <div className="text-center text-xs">
              <div className="mb-8 font-medium">For {shop.shopName}</div>
              <div className="border-t border-black/30 px-6 pt-1 text-ink-2">Authorised signatory</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
