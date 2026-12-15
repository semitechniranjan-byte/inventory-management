import SaleForm from "@/components/SaleForm";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { billingProducts } from "@/lib/billing-products";
import { linesFromItems } from "@/lib/billing";

export default async function NewQuotation({ searchParams }: { searchParams: Promise<{ from?: string }> }) {
  const { from } = await searchParams;
  const [products, src] = await Promise.all([
    billingProducts(),
    from ? prisma.quotation.findUnique({ where: { id: Number(from) || 0 }, include: { items: true } }) : null,
  ]);
  const known = new Set(products.map((p) => p.id));
  return (
    <>
      <PageHeader
        title={src ? `Copy of ${src.quoteNo}` : "New quotation"}
        subtitle={src ? "Same items and rates – change the customer or anything else, then save as a new quotation." : "Give the customer a price estimate. Stock does not change until you make it a bill."}
      />
      <SaleForm
        products={products}
        mode="quote"
        initial={src ? { discount: Number(src.discount), validDays: src.validDays, note: src.note ?? "", lines: linesFromItems(src.items.filter((i) => known.has(i.productId))) } : undefined}
      />
    </>
  );
}
