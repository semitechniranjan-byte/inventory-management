"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireSession } from "@/lib/session";
import { refreshData } from "@/lib/cache";
import { r2 } from "@/lib/billing";

export type ReturnState = { error?: string } | null;

/**
 * Take items back from a bill. Stock goes up, the bill's net value goes down.
 * The money is first taken off any udhaar still due; only the rest is refunded to the customer.
 */
export async function createReturn(_: ReturnState, form: FormData): Promise<ReturnState> {
  const session = await requireSession();
  const saleId = Number(form.get("saleId"));
  const refundMode = String(form.get("refundMode") || "Cash");
  const note = String(form.get("note") || "").trim() || null;
  let retId = 0;
  try {
    retId = await prisma.$transaction(async (tx) => {
      const sale = await tx.sale.findUnique({ where: { id: saleId }, include: { items: { include: { product: true } } } });
      if (!sale) throw new Error("Bill not found");
      const picked = sale.items
        .map((i) => ({ i, qty: Math.floor(Number(form.get(`qty_${i.id}`)) || 0) }))
        .filter((x) => x.qty > 0);
      if (!picked.length) throw new Error("Enter the quantity being returned for at least one item");
      let amount = 0;
      const rows = [];
      for (const { i, qty } of picked) {
        const left = i.quantity - i.returnedQty;
        if (qty > left) throw new Error(`Only ${left} ${i.product.unit} of ${i.product.name} can be returned`);
        // value per base unit after the bill discount; the last unit takes any rounding left over
        const value = qty === left ? r2(Number(i.lineTotal) - Number(i.returnedAmount)) : r2((Number(i.lineTotal) / i.quantity) * qty);
        amount += value;
        rows.push({ saleItemId: i.id, quantity: qty, amount: value });
        await tx.saleItem.update({ where: { id: i.id }, data: { returnedQty: { increment: qty }, returnedAmount: { increment: value } } });
        await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: qty } } });
      }
      amount = r2(amount);
      const netAfter = r2(Number(sale.total) - Number(sale.returned) - amount);
      const refund = r2(Math.max(0, Number(sale.paid) - netAfter));
      const [{ max }] = await tx.$queryRaw<{ max: number | null }[]>`
        SELECT MAX(CAST(SUBSTRING("returnNo" FROM 5) AS INTEGER)) AS max FROM "SaleReturn" WHERE "returnNo" ~ '^RET-[0-9]+$'`;
      const returnNo = `RET-${String(Number(max ?? 0) + 1).padStart(6, "0")}`;
      const ret = await tx.saleReturn.create({
        data: { returnNo, saleId, amount, refund, refundMode: refund > 0 ? refundMode : null, note, createdBy: session.name, items: { create: rows } },
      });
      await tx.sale.update({
        where: { id: saleId },
        data: {
          returned: { increment: amount },
          ...(refund > 0
            ? { paid: { decrement: refund }, payments: { create: { amount: -refund, mode: refundMode, note: `Refund ${returnNo}`, createdBy: session.name } } }
            : {}),
        },
      });
      return ret.id;
    });
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save the return" };
  }
  refreshData();
  redirect(`/sales/${saleId}?returned=${retId}`);
}

/** Undo a return: items leave stock again and any refund is taken back as paid. */
export async function deleteReturn(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const ret = await prisma.saleReturn.findUnique({ where: { id }, include: { items: { include: { saleItem: true } } } });
  if (!ret) return;
  await prisma.$transaction(async (tx) => {
    for (const it of ret.items) {
      await tx.saleItem.update({ where: { id: it.saleItemId }, data: { returnedQty: { decrement: it.quantity }, returnedAmount: { decrement: it.amount } } });
      await tx.product.update({ where: { id: it.saleItem.productId }, data: { stock: { decrement: it.quantity } } });
    }
    await tx.payment.deleteMany({ where: { saleId: ret.saleId, note: `Refund ${ret.returnNo}` } });
    await tx.sale.update({ where: { id: ret.saleId }, data: { returned: { decrement: ret.amount }, paid: { increment: ret.refund } } });
    await tx.saleReturn.delete({ where: { id } });
  });
  refreshData();
  redirect(`/sales/${ret.saleId}`);
}
