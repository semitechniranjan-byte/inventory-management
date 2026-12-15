import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import SaleForm from "@/components/SaleForm";
import Notice from "@/components/Notice";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";
import { billingProducts } from "@/lib/billing-products";
import { linesFromItems } from "@/lib/billing";

export default async function EditSale({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  if ((await getSession())?.role !== "ADMIN") redirect(`/sales/${id}`);
  const [sale, products] = await Promise.all([
    id ? prisma.sale.findUnique({ where: { id }, include: { items: true, _count: { select: { returns: true } } } }) : null,
    billingProducts(),
  ]);
  if (!sale) notFound();
  // what this bill already holds counts as available while editing it
  const held = new Map<number, number>();
  for (const i of sale.items) held.set(i.productId, (held.get(i.productId) ?? 0) + i.quantity);
  const known = new Set(products.map((p) => p.id));
  return (
    <>
      <PageHeader title={`Edit bill ${sale.invoiceNo}`} subtitle="Change items, quantities, rates or discount" actions={<Link href={`/sales/${sale.id}`} className="btn-ghost"><ArrowLeft className="h-4 w-4" /> Back to bill</Link>} />
      {sale._count.returns > 0 ? (
        <Notice tone="error">This bill has returns. Undo the returns on the bill first, then edit it.</Notice>
      ) : (
        <SaleForm
          mode="edit"
          products={products.map((p) => ({ ...p, stock: p.stock + (held.get(p.id) ?? 0) }))}
          initial={{
            editSaleId: sale.id, invoiceNo: sale.invoiceNo,
            customerName: sale.customerName ?? "", customerPhone: sale.customerPhone ?? "",
            customerGstin: sale.customerGstin ?? "", customerAddress: sale.customerAddress ?? "",
            discount: Number(sale.discount),
            lines: linesFromItems(sale.items.filter((i) => known.has(i.productId))),
          }}
        />
      )}
    </>
  );
}
