"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireSession } from "@/lib/session";
import { refreshCachesOnly, refreshData } from "@/lib/cache";
import { priceLines, r2, type CartItem } from "@/lib/billing";

export type SaleInput = {
  customerName?: string;
  customerPhone?: string;
  paymentMode: string;
  discount?: number;
  /** Amount received now. Missing = full payment; less than the total = the rest is udhaar. */
  paidNow?: number;
  /** Quotation this bill was made from. */
  quoteId?: number;
  items: CartItem[];
};

export async function createSale(input: SaleInput): Promise<{ error?: string; id?: number }> {
  const session = await requireSession();
  const items = input.items.filter((i) => i.quantity > 0);
  if (!items.length) return { error: "Add at least one product" };
  const partPayment = input.paidNow !== undefined && input.paidNow !== null;
  if (partPayment && !input.customerName?.trim() && !input.customerPhone?.trim())
    return { error: "For credit (balance due), enter the customer's name or phone" };

  try {
    const sale = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({ where: { id: { in: items.map((i) => i.productId) } } });
      const bill = priceLines(products, items, input.discount ?? 0);
      for (const l of bill.lines) {
        const upd = await tx.product.updateMany({
          where: { id: l.productId, stock: { gte: l.quantity } },
          data: { stock: { decrement: l.quantity } },
        });
        if (upd.count === 0) throw new Error(`Not enough stock for ${l.product.name} (available: ${l.product.stock} ${l.product.unit})`);
      }
      // Next number after the highest INV-000123 style invoice.
      const [{ max }] = await tx.$queryRaw<{ max: number | null }[]>`
        SELECT MAX(CAST(SUBSTRING("invoiceNo" FROM 5) AS INTEGER)) AS max FROM "Sale" WHERE "invoiceNo" ~ '^INV-[0-9]+$'`;
      const billTotal = bill.total;
      const paid = partPayment ? r2(Math.min(Math.max(0, Number(input.paidNow) || 0), billTotal)) : billTotal;
      const mode = input.paymentMode && input.paymentMode !== "Credit" ? input.paymentMode : "Cash";
      const created = await tx.sale.create({
        data: {
          invoiceNo: `INV-${String(Number(max ?? 0) + 1).padStart(6, "0")}`,
          customerName: input.customerName?.trim() || null,
          customerPhone: input.customerPhone?.replace(/[^\d+]/g, "") || null,
          // "Credit" = nothing paid yet; otherwise how the money received was paid
          paymentMode: paid === 0 ? "Credit" : mode,
          paid,
          payments: paid > 0 ? { create: { amount: paid, mode, createdBy: session.name, note: "At billing" } } : undefined,
          subtotal: bill.gross,
          discount: bill.discount,
          taxTotal: bill.taxTotal,
          total: billTotal,
          createdBy: session.name,
          items: {
            create: bill.lines.map((l) => ({
              productId: l.productId, quantity: l.quantity, unitPrice: l.unitPrice, unitCost: l.product.costPrice,
              lineTotal: l.lineTotal, gstRate: l.gstRate, taxAmount: l.taxAmount, serials: l.serials,
              unitQty: l.unitQty, unitLabel: l.unitLabel,
            })),
          },
        },
      });
      if (input.quoteId) {
        await tx.quotation.updateMany({ where: { id: input.quoteId, status: "OPEN" }, data: { status: "CONVERTED", saleId: created.id } });
      }
      return created;
    });
    refreshData();
    return { id: sale.id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save sale" };
  }
}

export async function deleteSale(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  await prisma.$transaction(async (tx) => {
    const items = await tx.saleItem.findMany({ where: { saleId: id } });
    for (const i of items) {
      await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity - i.returnedQty } } });
    }
    await tx.sale.delete({ where: { id } });
  });
  refreshData();
  redirect("/sales");
}

/** Correct the customer / payment details of a bill (items stay the same). */
export async function updateSaleDetails(_: unknown, form: FormData): Promise<{ ok?: string } | null> {
  await requireAdmin();
  const id = Number(form.get("id"));
  await prisma.sale.update({
    where: { id },
    data: {
      customerName: String(form.get("customerName") || "").trim() || null,
      customerPhone: String(form.get("customerPhone") || "").replace(/[^\d+]/g, "") || null,
      paymentMode: String(form.get("paymentMode") || "Cash"),
    },
  });
  refreshCachesOnly();
  return { ok: "Saved" };
}

/** Record money received later against a bill's udhaar (staff and admin). */
export async function addPayment(_: unknown, form: FormData): Promise<{ ok?: string; error?: string } | null> {
  const session = await requireSession();
  const saleId = Number(form.get("saleId"));
  const amount = r2(Number(form.get("amount")));
  const mode = String(form.get("mode") || "Cash");
  const note = String(form.get("note") || "").trim() || null;
  if (!(amount > 0)) return { error: "Enter the amount received" };
  const sale = await prisma.sale.findUnique({ where: { id: saleId }, select: { total: true, paid: true } });
  if (!sale) return { error: "Bill not found" };
  const due = r2(Number(sale.total) - Number(sale.paid));
  if (due <= 0) return { error: "This bill is already fully paid" };
  if (amount > due) return { error: `Only ${due.toLocaleString("en-IN")} is due on this bill` };
  await prisma.$transaction([
    prisma.payment.create({ data: { saleId, amount, mode, note, createdBy: session.name } }),
    prisma.sale.update({ where: { id: saleId }, data: { paid: { increment: amount } } }),
  ]);
  refreshCachesOnly();
  return { ok: amount === due ? "Payment saved – bill is now fully paid" : "Payment saved" };
}

/** Remove a wrongly entered payment (admin only). */
export async function deletePayment(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const p = await prisma.payment.findUnique({ where: { id } });
  if (!p) return;
  await prisma.$transaction([
    prisma.payment.delete({ where: { id } }),
    prisma.sale.update({ where: { id: p.saleId }, data: { paid: { decrement: p.amount } } }),
  ]);
  refreshData();
  redirect(`/sales/${p.saleId}`);
}
