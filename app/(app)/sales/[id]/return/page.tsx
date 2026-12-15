import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import ReturnForm from "@/components/ReturnForm";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { docItems } from "@/components/BillDocument";

export default async function ReturnPage({ params }: { params: Promise<{ id: string }> }) {
  const id = Number((await params).id);
  const sale = id ? await prisma.sale.findUnique({ where: { id }, include: { items: { include: { product: true } } } }) : null;
  if (!sale) notFound();
  const billed = docItems(sale.items);
  return (
    <>
      <PageHeader title={`Return items – ${sale.invoiceNo}`} subtitle={`${sale.customerName ?? "Walk-in customer"} · enter how much of each item is coming back`} actions={<Link href={`/sales/${sale.id}`} className="btn-ghost"><ArrowLeft className="h-4 w-4" /> Back to bill</Link>} />
      <ReturnForm
        saleId={sale.id}
        paid={Number(sale.paid)}
        net={Number(sale.total) - Number(sale.returned)}
        items={sale.items.map((i, idx) => ({
          id: i.id, name: i.product.name, unit: i.product.unit, sold: i.quantity, left: i.quantity - i.returnedQty,
          perUnit: Number(i.lineTotal) / i.quantity,
          altUnit: i.product.altUnit && i.product.altFactor && i.product.altFactor > 1 ? i.product.altUnit : null,
          altFactor: i.product.altUnit && i.product.altFactor && i.product.altFactor > 1 ? i.product.altFactor : null,
          billed: `${billed[idx].qty} ${billed[idx].unit}${billed[idx].baseNote ? ` (${billed[idx].baseNote})` : ""}`,
        }))}
      />
    </>
  );
}
