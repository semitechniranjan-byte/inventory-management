import SaleForm, { type SaleInitial } from "@/components/SaleForm";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { billingProducts } from "@/lib/billing-products";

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
        lines: q.items
          .filter((i) => active.has(i.productId))
          .map((i) => {
            const alt = !!(i.unitLabel && i.unitQty != null);
            const qty = alt ? Number(i.unitQty) : i.quantity;
            // price per unit as quoted, before the bill discount
            const rate = Math.round((Number(i.unitPrice) * i.quantity * 100) / qty) / 100;
            return { productId: i.productId, quantity: qty, unitPrice: rate, serials: "", alt };
          }),
      }
    : undefined;
  return (
    <>
      <PageHeader title="New sale" subtitle="Stock is reduced automatically when the sale is completed" />
      <SaleForm products={products} initial={initial} />
    </>
  );
}
