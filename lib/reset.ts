import { prisma } from "./prisma";

/** What "Clear transactions" deletes – business history only, never master data. */
export async function transactionCounts() {
  const [sales, payments, returns, quotations, stockEntries, purchaseOrders, supplierPayments, cashCloses] = await Promise.all([
    prisma.sale.count(), prisma.payment.count(), prisma.saleReturn.count(), prisma.quotation.count(),
    prisma.stockEntry.count(), prisma.purchaseOrder.count(), prisma.supplierPayment.count(), prisma.cashClose.count(),
  ]);
  return [
    { label: "Sales bills (with their items)", count: sales },
    { label: "Payments received & refunds", count: payments },
    { label: "Sales returns", count: returns },
    { label: "Quotations", count: quotations },
    { label: "Stock-in records", count: stockEntries },
    { label: "Purchase orders", count: purchaseOrders },
    { label: "Payments to suppliers", count: supplierPayments },
    { label: "Daily closing cash counts", count: cashCloses },
  ];
}

/** Kept by every reset. */
export async function masterCounts() {
  const [products, categories, brands, suppliers, customers, users] = await Promise.all([
    prisma.product.count(), prisma.category.count(), prisma.brand.count(), prisma.supplier.count(), prisma.customer.count(), prisma.user.count(),
  ]);
  return { products, categories, brands, suppliers, customers, users };
}

export async function stockCounts() {
  const [withStock, units, opening] = await Promise.all([
    prisma.product.count({ where: { stock: { not: 0 } } }),
    prisma.product.aggregate({ _sum: { stock: true } }),
    prisma.supplier.count({ where: { openingBalance: { not: 0 } } }),
  ]);
  return { withStock, units: units._sum.stock ?? 0, suppliersWithOpening: opening };
}
