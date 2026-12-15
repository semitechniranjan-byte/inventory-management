import { prisma } from "@/lib/prisma";
import { csvResponse } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const from = sp.get("from");
  const to = sp.get("to");
  const since = from ? new Date(`${from}T00:00:00+05:30`) : new Date(Date.now() - 31 * 86400000);
  const items = await prisma.saleItem.findMany({
    where: { sale: { createdAt: { gte: since, ...(to ? { lte: new Date(`${to}T23:59:59+05:30`) } : {}) } } },
    include: { sale: true, product: { include: { category: { include: { parent: true } } } } },
    orderBy: { sale: { createdAt: "asc" } },
    take: 50000,
  });
  return csvResponse(
    `sales-${from ?? since.toISOString().slice(0, 10)}-to-${to ?? "today"}.csv`,
    ["Date", "Invoice", "Customer", "Phone", "Payment", "Billed by", "SKU", "Product", "Category", "Qty", "Rate", "Amount", "GST %", "GST amount", "Returned qty", "Returned amount", "Cost", "Profit", "Serial no."],
    items.map((i) => [
      i.sale.createdAt.toLocaleString("en-IN", { timeZone: process.env.APP_TIMEZONE || "Asia/Kolkata" }),
      i.sale.invoiceNo, i.sale.customerName, i.sale.customerPhone, i.sale.paymentMode, i.sale.createdBy,
      i.product.sku, i.product.name, i.product.category.parent ? `${i.product.category.parent.name} > ${i.product.category.name}` : i.product.category.name,
      i.quantity, Number(i.unitPrice), Number(i.lineTotal), Number(i.gstRate), Number(i.taxAmount),
      i.returnedQty, Number(i.returnedAmount),
      (Number(i.unitCost) * (i.quantity - i.returnedQty)).toFixed(2),
      (Number(i.lineTotal) - Number(i.returnedAmount) - Number(i.unitCost) * (i.quantity - i.returnedQty)).toFixed(2), i.serials,
    ]),
  );
}
