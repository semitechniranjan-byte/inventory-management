"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin, requireSession } from "@/lib/session";
import { refreshCachesOnly, refreshData } from "@/lib/cache";

export type StockState = { error?: string; ok?: string } | null;

/** Supplier record matching a typed name (case-insensitive), if any. */
async function supplierByName(name: string | null) {
  if (!name) return null;
  return prisma.supplier.findFirst({ where: { name: { equals: name, mode: "insensitive" } }, select: { id: true, name: true } });
}

export async function addStock(_: StockState, form: FormData): Promise<StockState> {
  const session = await requireSession();
  const productId = Number(form.get("productId"));
  const enteredQty = Math.floor(Number(form.get("quantity")));
  const inAlt = form.get("uom") === "alt";
  const paidNow = Math.max(0, Number(form.get("paidNow")) || 0);
  const payMode = String(form.get("payMode") || "Cash");
  const unitCostRaw = String(form.get("unitCost") || "").trim();
  const supplier = String(form.get("supplier") || "").trim() || null;
  const note = String(form.get("note") || "").trim() || null;
  const updateCost = form.get("updateCost") === "on";
  if (!productId) return { error: "Choose a product" };
  if (!enteredQty || enteredQty < 1) return { error: "Quantity must be at least 1" };

  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) return { error: "Product not found" };
  const factor = inAlt && product.altUnit && product.altFactor ? product.altFactor : 1;
  const quantity = enteredQty * factor;
  // Cost is entered per the unit chosen; stored per base unit.
  const unitCost = unitCostRaw === "" ? Number(product.costPrice) : Number(unitCostRaw) / factor;
  if (!(unitCost >= 0)) return { error: "Invalid cost" };
  const sup = await supplierByName(supplier);
  if (paidNow > 0 && !sup) return { error: "To record a payment, choose a supplier from your Suppliers list" };

  await prisma.$transaction([
    prisma.stockEntry.create({ data: { productId, quantity, unitCost: Math.round(unitCost * 100) / 100, supplier: sup?.name ?? supplier, supplierId: sup?.id ?? null, note } }),
    prisma.product.update({
      where: { id: productId },
      data: { stock: { increment: quantity }, ...(updateCost ? { costPrice: Math.round(unitCost * 100) / 100 } : {}) },
    }),
    ...(paidNow > 0 && sup
      ? [prisma.supplierPayment.create({ data: { supplierId: sup.id, amount: Math.round(paidNow * 100) / 100, mode: payMode, note: note ? `With stock: ${note}` : `With stock: ${product.name}`, createdBy: session.name } })]
      : []),
  ]);
  refreshData();
  const shown = factor > 1 ? `${enteredQty} ${product.altUnit} (${quantity} ${product.unit})` : `${quantity} ${product.unit}`;
  return { ok: `Added ${shown} to ${product.name}` };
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
      data: await (async () => {
        const name = String(form.get("supplier") || "").trim() || null;
        const sup = await supplierByName(name);
        return { quantity, unitCost, supplier: sup?.name ?? name, supplierId: sup?.id ?? null, note: String(form.get("note") || "").trim() || null };
      })(),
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
