"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { refreshCachesOnly, refreshData } from "@/lib/cache";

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
  refreshData();
  return { ok: `Added ${quantity} ${product.unit} to ${product.name}` };
}

export async function adjustStock(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const stock = Math.max(0, Math.floor(Number(form.get("stock"))));
  if (Number.isFinite(stock)) await prisma.product.update({ where: { id }, data: { stock } });
  refreshData();
}

/** Edit a stock-in record; the product's stock moves by the difference. */
export async function updateStockEntry(_: StockState, form: FormData): Promise<StockState> {
  await requireAdmin();
  const id = Number(form.get("id"));
  const quantity = Math.floor(Number(form.get("quantity")));
  const unitCost = Number(form.get("unitCost"));
  if (!quantity || quantity < 1) return { error: "Quantity must be at least 1" };
  if (!(unitCost >= 0)) return { error: "Invalid cost" };
  const entry = await prisma.stockEntry.findUnique({ where: { id }, include: { product: true } });
  if (!entry) return { error: "Record not found" };
  const diff = quantity - entry.quantity;
  if (entry.product.stock + diff < 0) return { error: `Can't reduce – only ${entry.product.stock} ${entry.product.unit} left in stock` };
  await prisma.$transaction([
    prisma.stockEntry.update({
      where: { id },
      data: { quantity, unitCost, supplier: String(form.get("supplier") || "").trim() || null, note: String(form.get("note") || "").trim() || null },
    }),
    prisma.product.update({ where: { id: entry.productId }, data: { stock: { increment: diff } } }),
  ]);
  refreshCachesOnly();
  return { ok: "Saved" };
}

/** Delete a stock-in record and take that quantity back out of stock. */
export async function deleteStockEntry(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const entry = await prisma.stockEntry.findUnique({ where: { id }, include: { product: true } });
  if (!entry) return;
  await prisma.$transaction([
    prisma.stockEntry.delete({ where: { id } }),
    prisma.product.update({ where: { id: entry.productId }, data: { stock: Math.max(0, entry.product.stock - entry.quantity) } }),
  ]);
  refreshData();
}
