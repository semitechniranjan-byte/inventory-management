import SaleForm, { type SaleInitial } from "@/components/SaleForm";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { billingProducts } from "@/lib/billing-products";
import { linesFromItems } from "@/lib/billing";

export default async function NewSale({ searchParams }: { searchParams: Promise<{ quote?: string }> }) {
  const { quote } = await searchParams;
  const [products, q] = await Promise.all([
    billingProducts(),
    quote ? prisma.quotation.findFirst({ where: { id: Number(quote) || 0, status: "OPEN" }, include: { items: true } }) : null,
  ]);
  const active = new Set(products.map((p) => p.id));
  const initial: SaleInitial | undefined = q
    ? {
        quoteId: q.id,
        quoteNo: q.quoteNo,
        customerName: q.customerName ?? "",
        customerPhone: q.customerPhone ?? "",
        discount: Number(q.discount),
        customerGstin: q.customerGstin ?? "",
        customerAddress: q.customerAddress ?? "",
        lines: linesFromItems(q.items.filter((i) => active.has(i.productId))),
      }
    : undefined;
  return (
    <>
      <PageHeader title="New sale" subtitle="Stock is reduced automatically when the sale is completed" />
      <SaleForm products={products} initial={initial} />
    </>
  );
}
