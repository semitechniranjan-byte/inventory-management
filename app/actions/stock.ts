"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export type StockState = { error?: string; ok?: string } | null;

export async function addStock(_: StockState, form: FormData): Promise<StockState> {
  const productId = Number(form.get("productId"));
  const quantity = Math.floor(Number(form.get("quantity")));
  const unitCostRaw = String(form.get("unitCost") || "").trim();
  const supplier = String(form.get("supplier") || "").trim() || null;
  const note = String(form.get("note") || "").trim() || null;
  const updateCost = form.get("updateCost") === "on";
  if (!productId) return { error: "Choose a product" };
  if (!quantity || quantity < 1) return { error: "Quantity must be at least 1" };

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return { error: "Product not found" };
  const unitCost = unitCostRaw === "" ? Number(product.costPrice) : Number(unitCostRaw);
  if (!(unitCost >= 0)) return { error: "Invalid cost" };

  await prisma.$transaction([
    prisma.stockEntry.create({ data: { productId, quantity, unitCost, supplier, note } }),
    prisma.product.update({
      where: { id: productId },
      data: { stock: { increment: quantity }, ...(updateCost ? { costPrice: unitCost } : {}) },
    }),
  ]);
  revalidatePath("/", "layout");
  return { ok: `Added ${quantity} ${product.unit} to ${product.name}` };
}

export async function adjustStock(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const stock = Math.max(0, Math.floor(Number(form.get("stock"))));
  if (Number.isFinite(stock)) await prisma.product.update({ where: { id }, data: { stock } });
  revalidatePath("/", "layout");
}
