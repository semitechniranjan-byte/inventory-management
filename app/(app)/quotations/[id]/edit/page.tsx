import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SaleForm from "@/components/SaleForm";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { billingProducts } from "@/lib/billing-products";
import { linesFromItems } from "@/lib/billing";

export default async function EditQuotation({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const [q, products] = await Promise.all([id ? prisma.quotation.findUnique({ where: { id }, include: { items: true } }) : null, billingProducts()]);
  if (!q) notFound();
  if (q.status === "CONVERTED") redirect(`/quotations/${q.id}`);
  const known = new Set(products.map((p) => p.id));
  return (
    <>
      <PageHeader title={`Edit quotation ${q.quoteNo}`} subtitle="Change items, rates, discount or validity" actions={<Link href={`/quotations/${q.id}`} className="btn-ghost"><ArrowLeft className="h-4 w-4" /> Back</Link>} />
      <SaleForm
        mode="quote"
        products={products}
        initial={{
          editQuoteId: q.id,
          customerName: q.customerName ?? "", customerPhone: q.customerPhone ?? "",
          customerGstin: q.customerGstin ?? "", customerAddress: q.customerAddress ?? "",
          discount: Number(q.discount), validDays: q.validDays, note: q.note ?? "",
          lines: linesFromItems(q.items.filter((i) => known.has(i.productId))),
        }}
      />
    </>
  );
}
