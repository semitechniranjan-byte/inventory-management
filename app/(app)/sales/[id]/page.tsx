import SaleEditForm from "@/components/SaleEditForm";
import { ArrowLeft, Ban, MessageCircle, Pencil, Plus, Undo2 } from "lucide-react";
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
import { dateTime, money, money2 } from "@/lib/format";
import BillDocument, { docItems } from "@/components/BillDocument";
import { deleteReturn } from "@/app/actions/returns";

export default async function SaleDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string; returned?: string; edited?: string }> }) {
  const id = Number((await params).id);
  const sp = await searchParams;
  const isNew = sp.new === "1";
  if (!id) notFound();
  const [sale, shop, session] = await Promise.all([
    prisma.sale.findUnique({ where: { id }, include: { items: { include: { product: true } }, payments: { orderBy: { createdAt: "asc" } }, returns: { orderBy: { createdAt: "asc" }, include: { items: { include: { saleItem: { include: { product: true } } } } } }, quotation: { select: { id: true, quoteNo: true } } } }),
    getSettings(),
    getSession(),
  ]);
  if (!sale) notFound();

  const total = Number(sale.total);
  const tax = Number(sale.taxTotal);
  const discount = Number(sale.discount);
  const subtotal = Number(sale.subtotal) || total + discount;
  const paid = Number(sale.paid);
  const returned = Number(sale.returned);
  const net = Math.round((total - returned) * 100) / 100;
  const due = Math.round((net - paid) * 100) / 100;
  const refunded = sale.returns.reduce((a, r) => a + Number(r.refund), 0);
  const canReturn = sale.items.some((i) => i.quantity > i.returnedQty);
  const payStatus = due <= 0 ? { label: "Paid", cls: "bg-emerald-50 text-emerald-700" } : paid > 0 ? { label: "Partly paid", cls: "bg-amber-50 text-amber-800" } : { label: "Unpaid (credit)", cls: "bg-red-50 text-red-700" };

  const upiQr = shop.upiId
    ? await QRCode.toDataURL(`upi://pay?pa=${encodeURIComponent(shop.upiId)}&pn=${encodeURIComponent(shop.shopName)}&am=${(due > 0 ? due : net).toFixed(2)}&cu=INR&tn=${encodeURIComponent(sale.invoiceNo)}`, { margin: 1, width: 132 })
    : null;

  const waText = [
    `*${shop.shopName}*`,
    `Invoice ${sale.invoiceNo} – ${dateTime(sale.createdAt)}`,
    "",
    ...docItems(sale.items).map((i) => `• ${i.name} × ${i.qty} ${i.unit} = ${money(i.amount)}${i.serials ? ` (Serial: ${i.serials})` : ""}`),
    discount ? `Discount: −${money(discount)}` : "",
    `*Total: ${money(total)}* (${sale.paymentMode})`,
    returned > 0 ? `Returned: −${money(returned)} · Net: ${money(net)}` : "",
    due > 0 ? `Paid: ${money(paid)}\n*Balance due: ${money(due)}*` : "",
    "",
    shop.invoiceFooter,
  ].filter((l, idx, a) => l !== "" || a[idx - 1] !== "").join("\n");

  return (
    <div className="mx-auto max-w-4xl">
      {isNew && <Notice tone="success" className="mb-4 print:hidden">Sale saved and stock updated.{sale.quotation ? ` Quotation ${sale.quotation.quoteNo} marked as billed.` : ""}</Notice>}
      {sp.edited && <Notice tone="success" className="mb-4 print:hidden">Bill updated and stock adjusted.</Notice>}
      {sp.returned && <Notice tone="success" className="mb-4 print:hidden">Return saved. Items are back in stock{refunded > 0 ? " and the refund is recorded" : ""}.</Notice>}
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <Link href="/sales" className="btn-ghost"><ArrowLeft className="h-4 w-4" /> All sales</Link>
        <Link href="/sales/new" className="btn-primary"><Plus className="h-4 w-4" /> Another sale</Link>
        <PrintButton fileName={sale.invoiceNo} />
        <PrintButton fileName={sale.invoiceNo} pdf />
        {session?.role === "ADMIN" && !sale.returns.length && <Link href={`/sales/${sale.id}/edit`} className="btn-ghost"><Pencil className="h-4 w-4" /> Edit bill</Link>}
        {canReturn && <Link href={`/sales/${sale.id}/return`} className="btn-ghost"><Undo2 className="h-4 w-4" /> Return items</Link>}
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
              <div className="font-semibold">Receive due payment</div>
              <div className="text-xs text-ink-2">Paid {money2(paid)} of {money2(net)}</div>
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
      {sale.returns.length > 0 && (
        <div className="card mb-4 p-3 print:hidden">
          <div className="text-sm font-medium">Returns ({sale.returns.length})</div>
          <ul className="mt-2 divide-y divide-black/5 text-sm">
            {sale.returns.map((r) => (
              <li key={r.id} className="flex items-start justify-between gap-3 py-2">
                <div className="min-w-0">
                  <div><span className="font-medium">{r.returnNo}</span> <span className="tabular font-medium text-[#b42324]">−{money2(Number(r.amount))}</span> <span className="text-xs text-ink-2">· {dateTime(r.createdAt)}{r.createdBy ? ` · ${r.createdBy}` : ""}</span></div>
                  <div className="text-xs text-ink-2">{r.items.map((it) => `${it.saleItem.product.name} × ${it.quantity} ${it.saleItem.product.unit}`).join(", ")}</div>
                  <div className="text-xs text-ink-2">{Number(r.refund) > 0 ? `Refunded ${money2(Number(r.refund))} by ${r.refundMode}` : "Adjusted against balance due (no cash refund)"}{r.note ? ` · ${r.note}` : ""}</div>
                </div>
                {session?.role === "ADMIN" && (
                  <form action={deleteReturn}>
                    <input type="hidden" name="id" value={r.id} />
                    <ConfirmButton message="Undo this return? Items will be taken out of stock again and any refund reversed." className="text-xs text-red-600 hover:underline">Undo</ConfirmButton>
                  </form>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
      {session?.role === "ADMIN" && (
        <details className="card mb-4 p-3 print:hidden">
          <summary className="flex cursor-pointer list-none items-center gap-2 text-sm font-medium text-brand"><Pencil className="h-4 w-4" /> Edit customer &amp; payment</summary>
          <SaleEditForm sale={{ id: sale.id, customerName: sale.customerName, customerPhone: sale.customerPhone, paymentMode: sale.paymentMode }} />
        </details>
      )}
      <BillDocument
        shop={shop}
        title={shop.gstin ? "Tax Invoice" : "Invoice"}
        subtitle="Original for recipient"
        partyLabel="Bill to"
        party={{ name: sale.customerName ?? "Walk-in customer", phone: sale.customerPhone, gstin: sale.customerGstin, address: sale.customerAddress }}
        meta={[
          { label: "Invoice no.", value: <span className="font-semibold">{sale.invoiceNo}</span> },
          { label: "Date", value: dateTime(sale.createdAt) },
          { label: "Payment", value: <><span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${payStatus.cls}`}>{payStatus.label}</span> <span className="text-xs text-ink-2">{sale.paymentMode !== "Credit" ? sale.paymentMode : ""}</span></> },
          { label: "Billed by", value: sale.createdBy ?? "—" },
        ]}
        items={docItems(sale.items).map((d, idx) => {
          const it = sale.items[idx];
          return it.returnedQty > 0 ? { ...d, extra: <div className="text-xs font-medium text-[#b42324]">Returned: {it.returnedQty} {it.product.unit} ({money2(Number(it.returnedAmount))})</div> } : d;
        })}
        subtotal={subtotal}
        discount={discount}
        tax={tax}
        total={total}
        upiQr={upiQr}
        afterTotal={(returned > 0 || due > 0) && (
          <div className="space-y-1.5 p-4">
            {returned > 0 && <div className="flex justify-between"><span className="text-ink-2">Returned</span><span>−{money2(returned)}</span></div>}
            {returned > 0 && <div className="flex justify-between font-medium"><span>Net bill</span><span>{money2(net)}</span></div>}
            {(due > 0 || refunded > 0) && <div className="flex justify-between"><span className="text-ink-2">Paid{refunded > 0 ? " (after refund)" : ""}</span><span>{money2(paid)}</span></div>}
            {due > 0 && <div className="flex justify-between font-semibold text-[#b42324]"><span>Balance due</span><span>{money2(due)}</span></div>}
          </div>
        )}
      />
    </div>
  );
}
