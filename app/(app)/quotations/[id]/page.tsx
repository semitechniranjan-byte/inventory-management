import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Ban, Copy, MessageCircle, Pencil, ReceiptText, RotateCcw, Trash2 } from "lucide-react";
import BillDocument, { docItems } from "@/components/BillDocument";
import PrintButton from "@/components/PrintButton";
import ConfirmButton from "@/components/ConfirmButton";
import Notice from "@/components/Notice";
import { deleteQuotation, setQuotationStatus } from "@/app/actions/quotations";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { getSettings } from "@/lib/settings";
import { waLink } from "@/lib/whatsapp";
import { date, dateTime, money } from "@/lib/format";
import { quoteStatus, validTill } from "@/lib/quotes";

export default async function QuotationDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const id = Number((await params).id);
  const isNew = (await searchParams).new === "1";
  if (!id) notFound();
  const [q, shop, session] = await Promise.all([
    prisma.quotation.findUnique({ where: { id }, include: { items: { include: { product: true } }, sale: { select: { id: true, invoiceNo: true } } } }),
    getSettings(),
    getSession(),
  ]);
  if (!q) notFound();
  const st = quoteStatus(q);
  const items = docItems(q.items);
  const total = Number(q.total);
  const discount = Number(q.discount);
  const outOfStock = q.items.filter((i) => i.product.stock < i.quantity);

  const waText = [
    `*${shop.shopName}*`,
    `Quotation ${q.quoteNo} – ${date(q.createdAt)}`,
    "",
    ...items.map((i) => `• ${i.name}: ${i.qty} ${i.unit} × ${money(i.rate)} = ${money(i.amount)}`),
    discount ? `Discount: −${money(discount)}` : "",
    `*Total: ${money(total)}* (GST included)`,
    `Valid till ${date(validTill(q))}`,
    q.note ? `Note: ${q.note}` : "",
    "",
    shop.phone ? `Call ${shop.phone} to confirm the order.` : "",
  ].filter((l, idx, a) => l !== "" || a[idx - 1] !== "").join("\n");

  return (
    <div className="mx-auto max-w-4xl">
      {isNew && <Notice tone="success" className="mb-4 print:hidden">Quotation saved. Send it to the customer on WhatsApp or download the PDF.</Notice>}
      <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">
        <Link href="/quotations" className="btn-ghost"><ArrowLeft className="h-4 w-4" /> All quotations</Link>
        {q.status === "OPEN" && <Link href={`/sales/new?quote=${q.id}`} className="btn-primary"><ReceiptText className="h-4 w-4" /> Make bill</Link>}
        {q.sale && <Link href={`/sales/${q.sale.id}`} className="btn-primary"><ReceiptText className="h-4 w-4" /> View bill {q.sale.invoiceNo}</Link>}
        <PrintButton fileName={q.quoteNo} />
        <PrintButton fileName={q.quoteNo} pdf />
        <a href={waLink(q.customerPhone, waText)} target="_blank" rel="noopener noreferrer" className="btn-ghost"><MessageCircle className="h-4 w-4" /> Send on WhatsApp</a>
        {q.status !== "CONVERTED" && <Link href={`/quotations/${q.id}/edit`} className="btn-ghost"><Pencil className="h-4 w-4" /> Edit</Link>}
        <Link href={`/quotations/new?from=${q.id}`} className="btn-ghost"><Copy className="h-4 w-4" /> Copy</Link>
        <div className="ml-auto flex gap-2">
          {q.status !== "CONVERTED" && (
            <form action={setQuotationStatus}>
              <input type="hidden" name="id" value={q.id} />
              <input type="hidden" name="status" value={q.status === "OPEN" ? "CANCELLED" : "OPEN"} />
              <button className="btn-ghost">{q.status === "OPEN" ? <><Ban className="h-4 w-4" /> Mark cancelled</> : <><RotateCcw className="h-4 w-4" /> Re-open</>}</button>
            </form>
          )}
          {session?.role === "ADMIN" && (
            <form action={deleteQuotation}>
              <input type="hidden" name="id" value={q.id} />
              <ConfirmButton message={`Delete quotation ${q.quoteNo}? This cannot be undone.`} className="btn-danger" title="Delete quotation"><Trash2 className="h-4 w-4" /></ConfirmButton>
            </form>
          )}
        </div>
      </div>
      {q.status === "OPEN" && outOfStock.length > 0 && (
        <Notice tone="error" className="mb-4 print:hidden">Not enough stock right now for: {outOfStock.map((i) => `${i.product.name} (${i.product.stock} ${i.product.unit} left)`).join(", ")}. Receive stock before making the bill.</Notice>
      )}
      <BillDocument
        shop={shop}
        title="Quotation"
        subtitle={`Valid till ${date(validTill(q))}`}
        partyLabel="Quotation for"
        party={{ name: q.customerName ?? "Customer", phone: q.customerPhone, gstin: q.customerGstin, address: q.customerAddress }}
        meta={[
          { label: "Quotation no.", value: <span className="font-semibold">{q.quoteNo}</span> },
          { label: "Date", value: dateTime(q.createdAt) },
          { label: "Status", value: <span className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${st.cls}`}>{st.label}</span> },
          { label: "Prepared by", value: q.createdBy ?? "—" },
        ]}
        items={items}
        subtotal={Number(q.subtotal) || total + discount}
        discount={discount}
        tax={Number(q.taxTotal)}
        total={total}
        note={q.note}
      />
      <p className="mt-3 text-center text-xs text-ink-2 print:block">This is a quotation, not a tax invoice. Prices include GST and may change after the validity date.</p>
    </div>
  );
}
