"use server";

import { updateTag } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { refreshData } from "@/lib/cache";

export type ResetState = { error?: string; ok?: string } | null;

/** Marks the database as live so a deploy never loads demo data into it again. */
async function markLive(by: string) {
  const value = `${new Date().toISOString()} by ${by}`;
  await prisma.setting.upsert({ where: { key: "dataResetAt" }, create: { key: "dataResetAt", value }, update: { value } });
}

/**
 * Clears business history (bills, payments, returns, quotations, stock-in, purchase orders,
 * supplier payments, cash counts). Products, current stock, categories, brands, suppliers,
 * customers, staff logins and settings are kept.
 */
export async function clearTransactions(_: ResetState, form: FormData): Promise<ResetState> {
  const session = await requireAdmin();
  if (form.get("confirm") !== "RESET") return { error: "Type RESET in capital letters to confirm." };
  if (form.get("backup") !== "1") return { error: "Tick the box to confirm you have downloaded a backup." };
  await prisma.$transaction(async (tx) => {
    // Keep the customer list: save everyone found on bills before the bills go.
    await tx.$executeRaw`
      INSERT INTO "Customer" ("name", "phone", "gstin", "address")
      SELECT DISTINCT ON (COALESCE(s."customerPhone", lower(s."customerName")))
             COALESCE(s."customerName", s."customerPhone"), s."customerPhone", s."customerGstin", s."customerAddress"
      FROM "Sale" s
      WHERE (s."customerName" IS NOT NULL OR s."customerPhone" IS NOT NULL)
        AND NOT EXISTS (
          SELECT 1 FROM "Customer" c
          WHERE (s."customerPhone" IS NOT NULL AND c."phone" = s."customerPhone")
             OR (s."customerPhone" IS NULL AND lower(c."name") = lower(s."customerName")))
      ORDER BY COALESCE(s."customerPhone", lower(s."customerName")), s."createdAt" DESC`;
    await tx.$executeRawUnsafe(
      'TRUNCATE "SaleReturnItem", "SaleReturn", "Payment", "QuotationItem", "Quotation", "SaleItem", "Sale", "StockEntry", "PurchaseOrderItem", "PurchaseOrder", "SupplierPayment", "CashClose" RESTART IDENTITY',
    );
  });
  await markLive(session.name);
  refreshData();
  updateTag("settings");
  return { ok: "Done. All sales and other transactions are cleared – the dashboard now starts from zero. Products, stock, customers and suppliers are kept." };
}

/** Separate, explicit step: set every product's stock to 0 and clear suppliers' opening balances. */
export async function zeroStock(_: ResetState, form: FormData): Promise<ResetState> {
  const session = await requireAdmin();
  if (form.get("confirm") !== "ZERO") return { error: "Type ZERO in capital letters to confirm." };
  await prisma.$transaction([
    prisma.product.updateMany({ data: { stock: 0 } }),
    prisma.supplier.updateMany({ data: { openingBalance: 0 } }),
  ]);
  await markLive(session.name);
  refreshData();
  return { ok: "Done. Every product now shows 0 in stock and supplier opening balances are 0. Add your real stock from Stock In or the product page." };
}

/**
 * Separate, explicit step: delete every product (categories, brands, suppliers, customers,
 * logins and settings stay). Only allowed once there are no bills, so no history is broken.
 */
export async function deleteAllProducts(_: ResetState, form: FormData): Promise<ResetState> {
  const session = await requireAdmin();
  if (form.get("confirm") !== "DELETE") return { error: "Type DELETE in capital letters to confirm." };
  if ((await prisma.saleItem.count()) > 0) return { error: "There are still bills that use these products. Clear all transactions (step 2) first." };
  await prisma.$transaction(async (tx) => {
    // Stock-in, purchase-order and quotation lines of products go with them.
    await tx.$executeRawUnsafe('TRUNCATE "QuotationItem", "Quotation", "StockEntry", "PurchaseOrderItem", "PurchaseOrder" RESTART IDENTITY');
    await tx.product.deleteMany({});
  });
  await markLive(session.name);
  refreshData();
  return { ok: "Done. All products are deleted – add your real products from Products → Add product." };
}

/** Separate, explicit step: delete the saved customer list. Customers on existing bills still show. */
export async function deleteSavedCustomers(_: ResetState, form: FormData): Promise<ResetState> {
  const session = await requireAdmin();
  if (form.get("confirm") !== "DELETE") return { error: "Type DELETE in capital letters to confirm." };
  const { count } = await prisma.customer.deleteMany({});
  await markLive(session.name);
  refreshData();
  return { ok: `Done. ${count} saved customer${count === 1 ? "" : "s"} deleted.` };
}
