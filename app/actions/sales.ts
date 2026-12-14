"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export type SaleInput = {
  customerName?: string;
  customerPhone?: string;
  paymentMode: string;
  items: { productId: number; quantity: number; unitPrice: number }[];
};

export async function createSale(input: SaleInput): Promise<{ error?: string; id?: number }> {
  const items = input.items.filter((i) => i.quantity > 0);
  if (!items.length) return { error: "Add at least one product" };

  try {
    const sale = await prisma.$transaction(async (tx) => {
      const products = await tx.product.findMany({ where: { id: { in: items.map((i) => i.productId) } } });
      const byId = new Map(products.map((p) => [p.id, p]));
      let total = 0;
      const lines = [];
      for (const i of items) {
        const p = byId.get(i.productId);
        if (!p) throw new Error("A product in the cart no longer exists");
        const qty = Math.floor(i.quantity);
        // atomic decrement only if enough stock
        const upd = await tx.product.updateMany({
          where: { id: p.id, stock: { gte: qty } },
          data: { stock: { decrement: qty } },
        });
        if (upd.count === 0) throw new Error(`Not enough stock for ${p.name} (available: ${p.stock})`);
        const price = Math.max(0, Number(i.unitPrice));
        total += price * qty;
        lines.push({ productId: p.id, quantity: qty, unitPrice: price, unitCost: p.costPrice, lineTotal: price * qty });
      }
      const count = await tx.sale.count();
      const created = await tx.sale.create({
        data: {
          invoiceNo: `INV-${Date.now().toString(36).toUpperCase()}-${count + 1}`,
          customerName: input.customerName?.trim() || null,
          customerPhone: input.customerPhone?.trim() || null,
          paymentMode: input.paymentMode || "Cash",
          total,
          items: { create: lines },
        },
      });
      return created;
    });
    revalidatePath("/", "layout");
    return { id: sale.id };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not save sale" };
  }
}

export async function deleteSale(form: FormData) {
  const id = Number(form.get("id"));
  await prisma.$transaction(async (tx) => {
    const items = await tx.saleItem.findMany({ where: { saleId: id } });
    for (const i of items) {
      await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
    }
    await tx.sale.delete({ where: { id } });
  });
  revalidatePath("/", "layout");
  redirect("/sales");
}
