"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireSession } from "@/lib/session";
import { refreshCachesOnly, refreshData } from "@/lib/cache";
import { priceLines, r2, type CartItem } from "@/lib/billing";

export type SaleInput = {
  customerName?: string;
  customerPhone?: string;
  customerGstin?: string;
  customerAddress?: string;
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
          customerGstin: input.customerGstin?.trim().toUpperCase() || null,
          customerAddress: input.customerAddress?.trim() || null,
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
  const sale = await prisma.sale.findUnique({ where: { id: saleId }, select: { total: true, paid: true, returned: true } });
  if (!sale) return { error: "Bill not found" };
  const due = r2(Number(sale.total) - Number(sale.returned) - Number(sale.paid));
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

export type SaleEditInput = Omit<SaleInput, "paymentMode" | "paidNow" | "quoteId">;

/**
 * Change the items of a bill. The old items go back into stock, the new ones come out, and the totals are worked out again.
 * Payments stay; if the new total is less than what was paid, the difference is recorded as a cash refund.
 */
export async function updateSaleItems(saleId: number, input: SaleEditInput): Promise<{ error?: string }> {
  const session = await requireAdmin();
  const items = input.items.filter((i) => i.quantity > 0);
  if (!items.length) return { error: "Add at least one product" };
  try {
    await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findUnique({ where: { id: saleId }, include: { items: true, _count: { select: { returns: true } } } });
      if (!sale) throw new Error("Bill not found");
      if (sale._count.returns) throw new Error("This bill has returns. Undo the returns first, then edit the bill.");
      for (const i of sale.items) await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
      await tx.saleItem.deleteMany({ where: { saleId } });
      const products = await tx.product.findMany({ where: { id: { in: items.map((i) => i.productId) } } });
      const bill = priceLines(products, items, input.discount ?? 0);
      for (const l of bill.lines) {
        const upd = await tx.product.updateMany({ where: { id: l.productId, stock: { gte: l.quantity } }, data: { stock: { decrement: l.quantity } } });
        if (upd.count === 0) throw new Error(`Not enough stock for ${l.product.name} (available: ${l.product.stock} ${l.product.unit})`);
      }
      const refund = r2(Math.max(0, Number(sale.paid) - bill.total));
      await tx.sale.update({
        where: { id: saleId },
        data: {
          customerName: input.customerName?.trim() || null,
          customerPhone: input.customerPhone?.replace(/[^\d+]/g, "") || null,
          customerGstin: input.customerGstin?.trim().toUpperCase() || null,
          customerAddress: input.customerAddress?.trim() || null,
          subtotal: bill.gross, discount: bill.discount, taxTotal: bill.taxTotal, total: bill.total,
          ...(refund > 0 ? { paid: { decrement: refund }, payments: { create: { amount: -refund, mode: "Cash", note: "Refund – bill edited", createdBy: session.name } } } : {}),
          items: {
            create: bill.lines.map((l) => ({
              productId: l.productId, quantity: l.quantity, unitPrice: l.unitPrice, unitCost: l.product.costPrice,
              lineTotal: l.lineTotal, gstRate: l.gstRate, taxAmount: l.taxAmount, serials: l.serials,
              unitQty: l.unitQty, unitLabel: l.unitLabel,
            })),
          },
        },
      });
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save the bill" };
  }
  refreshData();
  return {};
}

/** One payment from a customer for several bills: settles the oldest bill first, then the next. */
export async function receiveCustomerPayment(_: unknown, form: FormData): Promise<{ ok?: string; error?: string } | null> {
  const session = await requireSession();
  const ids = String(form.get("billIds") || "").split(",").map(Number).filter(Boolean);
  let left = r2(Number(form.get("amount")));
  const mode = String(form.get("mode") || "Cash");
  const note = String(form.get("note") || "").trim() || null;
  if (!(left > 0)) return { error: "Enter the amount received" };
  const bills = await prisma.sale.findMany({ where: { id: { in: ids } }, orderBy: { createdAt: "asc" }, select: { id: true, invoiceNo: true, total: true, paid: true, returned: true } });
  const totalDue = r2(bills.reduce((a, b) => a + Math.max(0, Number(b.total) - Number(b.returned) - Number(b.paid)), 0));
  if (totalDue <= 0) return { error: "These bills are already fully paid" };
  if (left > totalDue) return { error: `Only ${totalDue.toLocaleString("en-IN")} is due in total` };
  const ops = [];
  const settled: string[] = [];
  for (const b of bills) {
    if (left <= 0) break;
    const due = r2(Number(b.total) - Number(b.returned) - Number(b.paid));
    if (due <= 0) continue;
    const pay = r2(Math.min(due, left));
    left = r2(left - pay);
    ops.push(
      prisma.payment.create({ data: { saleId: b.id, amount: pay, mode, note: note ?? "Combined payment", createdBy: session.name } }),
      prisma.sale.update({ where: { id: b.id }, data: { paid: { increment: pay } } }),
    );
    settled.push(`${b.invoiceNo} ${pay.toLocaleString("en-IN")}`);
  }
  await prisma.$transaction(ops);
  refreshCachesOnly();
  return { ok: `Payment saved: ${settled.join(", ")}` };
}
