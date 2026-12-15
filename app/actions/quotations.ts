"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireSession } from "@/lib/session";
import { refreshData } from "@/lib/cache";
import { priceLines, type CartItem } from "@/lib/billing";

export type QuoteInput = {
  customerName?: string;
  customerPhone?: string;
  customerGstin?: string;
  customerAddress?: string;
  discount?: number;
  validDays?: number;
  note?: string;
  items: CartItem[];
};

export async function createQuotation(input: QuoteInput): Promise<{ error?: string; id?: number }> {
  const session = await requireSession();
  const items = input.items.filter((i) => i.quantity > 0);
  if (!items.length) return { error: "Add at least one product" };
  try {
    const q = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({ where: { id: { in: items.map((i) => i.productId) } } });
      const bill = priceLines(products, items, input.discount ?? 0);
      const [{ max }] = await tx.$queryRaw<{ max: number | null }[]>`
        SELECT MAX(CAST(SUBSTRING("quoteNo" FROM 4) AS INTEGER)) AS max FROM "Quotation" WHERE "quoteNo" ~ '^QT-[0-9]+$'`;
      return tx.quotation.create({
        data: {
          quoteNo: `QT-${String(Number(max ?? 0) + 1).padStart(6, "0")}`,
          customerName: input.customerName?.trim() || null,
          customerPhone: input.customerPhone?.replace(/[^\d+]/g, "") || null,
          customerGstin: input.customerGstin?.trim().toUpperCase() || null,
          customerAddress: input.customerAddress?.trim() || null,
          subtotal: bill.gross,
          discount: bill.discount,
          taxTotal: bill.taxTotal,
          total: bill.total,
          validDays: Math.min(365, Math.max(1, Math.floor(Number(input.validDays) || 15))),
          note: input.note?.trim() || null,
          createdBy: session.name,
          items: {
            create: bill.lines.map((l) => ({
              productId: l.productId, quantity: l.quantity, unitPrice: l.unitPrice, lineTotal: l.lineTotal,
              gstRate: l.gstRate, taxAmount: l.taxAmount, unitQty: l.unitQty, unitLabel: l.unitLabel,
            })),
          },
        },
      });
    });
    refreshData();
    return { id: q.id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save quotation" };
  }
}

export async function setQuotationStatus(form: FormData) {
  await requireSession();
  const id = Number(form.get("id"));
  const status = String(form.get("status"));
  if (!["OPEN", "CANCELLED"].includes(status)) return;
  await prisma.quotation.updateMany({ where: { id, status: { not: "CONVERTED" } }, data: { status } });
  refreshData();
}

export async function deleteQuotation(form: FormData) {
  await requireAdmin();
  await prisma.quotation.delete({ where: { id: Number(form.get("id")) } });
  refreshData();
  redirect("/quotations");
}

/** Change an open (or cancelled) quotation. */
export async function updateQuotation(id: number, input: QuoteInput): Promise<{ error?: string; id?: number }> {
  await requireSession();
  const items = input.items.filter((i) => i.quantity > 0);
  if (!items.length) return { error: "Add at least one product" };
  try {
    await prisma.$transaction(async (tx) => {
      const q = await tx.quotation.findUnique({ where: { id } });
      if (!q) throw new Error("Quotation not found");
      if (q.status === "CONVERTED") throw new Error("This quotation is already billed and cannot be changed");
      const products = await tx.product.findMany({ where: { id: { in: items.map((i) => i.productId) } } });
      const bill = priceLines(products, items, input.discount ?? 0);
      await tx.quotationItem.deleteMany({ where: { quotationId: id } });
      await tx.quotation.update({
        where: { id },
        data: {
          customerName: input.customerName?.trim() || null,
          customerPhone: input.customerPhone?.replace(/[^\d+]/g, "") || null,
          customerGstin: input.customerGstin?.trim().toUpperCase() || null,
          customerAddress: input.customerAddress?.trim() || null,
          subtotal: bill.gross, discount: bill.discount, taxTotal: bill.taxTotal, total: bill.total,
          validDays: Math.min(365, Math.max(1, Math.floor(Number(input.validDays) || 15))),
          note: input.note?.trim() || null,
          items: {
            create: bill.lines.map((l) => ({
              productId: l.productId, quantity: l.quantity, unitPrice: l.unitPrice, lineTotal: l.lineTotal,
              gstRate: l.gstRate, taxAmount: l.taxAmount, unitQty: l.unitQty, unitLabel: l.unitLabel,
            })),
          },
        },
      });
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save quotation" };
  }
  refreshData();
  return { id };
}
