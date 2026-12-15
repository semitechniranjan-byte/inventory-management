import type { ReactNode } from "react";
import { money2, num } from "@/lib/format";
import { rupeesInWords } from "@/lib/words";
import type { Settings } from "@/lib/settings";

export type DocItem = {
  id: number; name: string; sku: string; hsn: string | null; serials?: string | null;
  qty: number; unit: string; baseNote?: string | null; rate: number; gst: number; amount: number; taxAmount: number; lineTotal: number;
  extra?: ReactNode;
};

/** Printable invoice / quotation layout shared by bills and quotations. */
export default function BillDocument({
  shop, title, subtitle, party, partyLabel, meta, items, subtotal, discount, tax, total, afterTotal, upiQr, note,
}: {
  shop: Settings; title: string; subtitle?: string; partyLabel: string;
  party: { name: string; phone?: string | null; gstin?: string | null; address?: string | null };
  meta: { label: string; value: ReactNode }[];
  items: DocItem[]; subtotal: number; discount: number; tax: number; total: number;
  afterTotal?: ReactNode; upiQr?: string | null; note?: string | null;
}) {
  const byRate = new Map<number, { taxable: number; tax: number }>();
  for (const i of items) {
    const t = byRate.get(i.gst) ?? { taxable: 0, tax: 0 };
    t.tax += i.taxAmount;
    t.taxable += i.lineTotal - i.taxAmount;
    byRate.set(i.gst, t);
  }
  return (
    <div className="card overflow-hidden print:rounded-none print:border-0 print:shadow-none [print-color-adjust:exact]">
      <div className="flex flex-wrap items-start justify-between gap-4 bg-[#0b1f3a] px-6 py-5 text-white sm:px-8">
        <div className="flex items-start gap-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {shop.logo && <img src={shop.logo} alt="" className="h-14 w-14 shrink-0 rounded-lg bg-white object-contain p-1" />}
          <div>
          <div className="text-2xl font-semibold tracking-tight">{shop.shopName}</div>
          {shop.address && <div className="mt-1 max-w-sm text-xs text-white/70">{shop.address}</div>}
          <div className="text-xs text-white/70">{[shop.phone, shop.email].filter(Boolean).join(" · ")}</div>
          {shop.gstin && <div className="mt-1 text-xs text-white/90">GSTIN: <span className="font-medium">{shop.gstin}</span></div>}
          </div>
        </div>
        <div className="text-right">
          <div className="text-xl font-semibold uppercase tracking-[0.2em]">{title}</div>
          {subtitle && <div className="mt-1 text-xs text-white/70">{subtitle}</div>}
        </div>
      </div>

      <div className="px-6 py-6 sm:px-8">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-black/10 p-4">
            <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-2">{partyLabel}</div>
            <div className="mt-1 text-base font-semibold">{party.name}</div>
            {party.address && <div className="text-sm text-ink-2">{party.address}</div>}
            {party.phone && <div className="text-sm text-ink-2">{party.phone}</div>}
            {party.gstin && <div className="mt-1 text-sm">GSTIN: <span className="font-medium">{party.gstin}</span></div>}
          </div>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-2 rounded-lg border border-black/10 p-4 text-sm">
            {meta.map((m) => (
              <div key={m.label}><dt className="text-[11px] font-semibold uppercase tracking-wide text-ink-2">{m.label}</dt><dd>{m.value}</dd></div>
            ))}
          </dl>
        </div>

        <div className="mt-6 overflow-x-auto rounded-lg border border-black/10">
          <table className="m-hide-1 m-hide-3 m-hide-6 w-full text-[13px] sm:text-sm md:min-w-[560px]">
            <thead className="bg-slate-100 text-left text-[11px] uppercase tracking-wide text-ink-2">
              <tr>
                <th className="px-2 py-2.5 font-semibold sm:px-3">#</th>
                <th className="px-2 py-2.5 font-semibold sm:px-3">Item description</th>
                <th className="px-2 py-2.5 font-semibold sm:px-3">HSN</th>
                <th className="px-2 py-2.5 text-right font-semibold sm:px-3">Qty</th>
                <th className="px-2 py-2.5 text-right font-semibold sm:px-3">Rate</th>
                <th className="px-2 py-2.5 text-right font-semibold sm:px-3">GST</th>
                <th className="px-2 py-2.5 text-right font-semibold sm:px-3">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              {items.map((i, idx) => (
                <tr key={i.id} className="align-top">
                  <td className="px-2 py-3 text-ink-2 sm:px-3">{idx + 1}</td>
                  <td className="px-2 py-3 sm:px-3">
                    <div className="font-medium">{i.name}</div>
                    <div className="text-xs text-ink-2">{i.sku}</div>
                    {i.serials && <div className="text-xs">Serial no: <span className="font-mono">{i.serials}</span></div>}
                    {i.extra}
                  </td>
                  <td className="px-2 py-3 text-ink-2 sm:px-3">{i.hsn ?? "—"}</td>
                  <td className="tabular px-2 py-3 text-right sm:px-3">
                    {num(i.qty)} <span className="text-xs text-ink-2">{i.unit}</span>
                    {i.baseNote && <div className="text-[11px] text-ink-2">= {i.baseNote}</div>}
                  </td>
                  <td className="tabular px-2 py-3 text-right sm:px-3">{money2(i.rate)}</td>
                  <td className="tabular px-2 py-3 text-right sm:px-3">{i.gst}%</td>
                  <td className="tabular px-2 py-3 text-right font-medium sm:px-3">{money2(i.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-[1fr_280px]">
          <div className="space-y-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-2">Amount in words</div>
              <div className="mt-0.5 text-sm font-medium">{rupeesInWords(total)}</div>
            </div>
            {note && (
              <div>
                <div className="text-[11px] font-semibold uppercase tracking-wide text-ink-2">Note</div>
                <div className="mt-0.5 whitespace-pre-line text-sm">{note}</div>
              </div>
            )}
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
                  <div className="mt-1 text-ink-2">Amount is filled in automatically</div>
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
            {afterTotal}
          </div>
        </div>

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
  );
}

/** Rows for BillDocument from bill / quotation items (handles the bigger unit). */
export function docItems(items: { id: number; quantity: number; unitPrice: unknown; lineTotal: unknown; gstRate: unknown; taxAmount: unknown; unitQty?: unknown; unitLabel?: string | null; serials?: string | null; product: { name: string; sku: string; hsn: string | null; unit: string } }[]): DocItem[] {
  return items.map((i) => {
    const amount = Math.round(Number(i.unitPrice) * i.quantity * 100) / 100;
    const alt = !!(i.unitLabel && i.unitQty != null && Number(i.unitQty) > 0);
    const qty = alt ? Number(i.unitQty) : i.quantity;
    return {
      id: i.id, name: i.product.name, sku: i.product.sku, hsn: i.product.hsn, serials: i.serials,
      qty, unit: alt ? i.unitLabel! : i.product.unit, baseNote: alt ? `${i.quantity} ${i.product.unit}` : null,
      rate: Math.round((amount / qty) * 100) / 100, gst: Number(i.gstRate), amount,
      taxAmount: Number(i.taxAmount), lineTotal: Number(i.lineTotal),
    };
  });
}
