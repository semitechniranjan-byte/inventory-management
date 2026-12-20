import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Full backup of the shop's data as one JSON file (owner only). Login passwords are left out. */
export async function GET() {
  const s = await getSession();
  if (!s || s.role !== "ADMIN") return new Response("Only the owner can download a backup", { status: 403 });
  const [categories, brands, products, suppliers, customers, users, settings, sales, saleItems, payments, saleReturns, saleReturnItems, quotations, quotationItems, stockEntries, purchaseOrders, purchaseOrderItems, supplierPayments, cashCloses] = await Promise.all([
    prisma.category.findMany(), prisma.brand.findMany(), prisma.product.findMany({ omit: { photo: true } }), prisma.supplier.findMany(), prisma.customer.findMany(),
    prisma.user.findMany({ omit: { passwordHash: true } }), prisma.setting.findMany(),
    prisma.sale.findMany(), prisma.saleItem.findMany(), prisma.payment.findMany(), prisma.saleReturn.findMany(), prisma.saleReturnItem.findMany(),
    prisma.quotation.findMany(), prisma.quotationItem.findMany(), prisma.stockEntry.findMany(), prisma.purchaseOrder.findMany(), prisma.purchaseOrderItem.findMany(),
    prisma.supplierPayment.findMany(), prisma.cashClose.findMany(),
  ]);
  const body = JSON.stringify({
    exportedAt: new Date().toISOString(),
    exportedBy: s.name,
    note: "Backup of all shop data. Product photos and login passwords are not included.",
    categories, brands, products, suppliers, customers, users, settings, sales, saleItems, payments, saleReturns, saleReturnItems,
    quotations, quotationItems, stockEntries, purchaseOrders, purchaseOrderItems, supplierPayments, cashCloses,
  }, null, 1);
  const day = new Date().toISOString().slice(0, 10);
  return new Response(body, {
    headers: { "Content-Type": "application/json; charset=utf-8", "Content-Disposition": `attachment; filename="shop-backup-${day}.json"`, "Cache-Control": "no-store" },
  });
}
