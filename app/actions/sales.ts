"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireAdmin, requireSession } from "@/lib/session";
import { refreshCachesOnly, refreshData } from "@/lib/cache";

export type SaleInput = {
  customerName?: string;
  customerPhone?: string;
  paymentMode: string;
  discount?: number;
  items: { productId: number; quantity: number; unitPrice: number; serials?: string }[];
};

const r2 = (n: number) => Math.round(n * 100) / 100;

export async function createSale(input: SaleInput): Promise<{ error?: string; id?: number }> {
  const session = await requireSession();
  const items = input.items.filter((i) => i.quantity > 0);
  if (!items.length) return { error: "Add at least one product" };

  try {
    const sale = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({ where: { id: { in: items.map((i) => i.productId) } } });
      const byId = new Map(products.map((p) => [p.id, p]));
      const gross = items.reduce((a, i) => a + Math.max(0, Number(i.unitPrice)) * Math.floor(i.quantity), 0);
      const discount = r2(Math.min(Math.max(0, Number(input.discount) || 0), gross));
      let remaining = discount;
      let total = 0;
      let taxTotal = 0;
      const lines = [];
      for (const [idx, i] of items.entries()) {
        const p = byId.get(i.productId);
        if (!p) throw new Error("A product in the cart no longer exists");
        const qty = Math.floor(i.quantity);
        const upd = await tx.product.updateMany({
          where: { id: p.id, stock: { gte: qty } },
          data: { stock: { decrement: qty } },
        });
        if (upd.count === 0) throw new Error(`Not enough stock for ${p.name} (available: ${p.stock})`);
        const price = Math.max(0, Number(i.unitPrice));
        const lineGross = price * qty;
        // spread the bill discount over lines in proportion to their value
        const share = idx === items.length - 1 ? remaining : r2(gross ? (discount * lineGross) / gross : 0);
        remaining = r2(remaining - share);
        const lineTotal = r2(lineGross - share);
        const rate = Number(p.gstRate);
        const taxAmount = r2(lineTotal - lineTotal / (1 + rate / 100)); // prices include GST
        total += lineTotal;
        taxTotal += taxAmount;
        lines.push({
          productId: p.id,
          quantity: qty,
          unitPrice: price,
          unitCost: p.costPrice,
          lineTotal,
          gstRate: rate,
          taxAmount,
          serials: i.serials?.trim() || null,
        });
      }
      // Next number after the highest INV-000123 style invoice.
      const [{ max }] = await tx.$queryRaw<{ max: number | null }[]>`
        SELECT MAX(CAST(SUBSTRING("invoiceNo" FROM 5) AS INTEGER)) AS max FROM "Sale" WHERE "invoiceNo" ~ '^INV-[0-9]+$'`;
      return tx.sale.create({
        data: {
          invoiceNo: `INV-${String(Number(max ?? 0) + 1).padStart(6, "0")}`,
          customerName: input.customerName?.trim() || null,
          customerPhone: input.customerPhone?.replace(/[^\d+]/g, "") || null,
          paymentMode: input.paymentMode || "Cash",
          subtotal: r2(gross),
          discount,
          taxTotal: r2(taxTotal),
          total: r2(total),
          createdBy: session.name,
          items: { create: lines },
        },
      });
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
      await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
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
