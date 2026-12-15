"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { getAlerts } from "@/lib/inventory";
import { requireAdmin } from "@/lib/session";
import { refreshData } from "@/lib/cache";

async function nextPoNo() {
  const n = await prisma.purchaseOrder.count();
  const d = new Date();
  return `PO-${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}-${String(n + 1).padStart(4, "0")}`;
}

/** One draft PO per supplier for every product that needs re-ordering (and is not already on order). */
export async function createPOsFromAlerts() {
  await requireAdmin();
  const alerts = (await getAlerts()).filter((a) => a.onOrder === 0 && a.suggestedOrderQty > 0);
  if (!alerts.length) redirect("/purchase-orders?msg=nothing");
  const products = await prisma.product.findMany({ where: { id: { in: alerts.map((a) => a.id) } }, select: { id: true, supplierId: true } });
  const supOf = new Map(products.map((p) => [p.id, p.supplierId]));
  const groups = new Map<number | null, typeof alerts>();
  for (const a of alerts) {
    const k = supOf.get(a.id) ?? null;
    groups.set(k, [...(groups.get(k) ?? []), a]);
  }
  let created = 0;
  for (const [supplierId, items] of groups) {
    await prisma.purchaseOrder.create({
      data: {
        poNo: await nextPoNo(),
        supplierId,
        note: "Created from re-order alerts",
        items: { create: items.map((a) => ({ productId: a.id, quantity: a.suggestedOrderQty, unitCost: a.costPrice })) },
      },
    });
    created++;
  }
  refreshData();
  redirect(`/purchase-orders?msg=created${created}`);
}

export async function createEmptyPO(form: FormData) {
  await requireAdmin();
  const supplierId = Number(form.get("supplierId") || 0) || null;
  const po = await prisma.purchaseOrder.create({ data: { poNo: await nextPoNo(), supplierId } });
  redirect(`/purchase-orders/${po.id}`);
}

async function assertDraft(id: number) {
  const po = await prisma.purchaseOrder.findUnique({ where: { id } });
  if (!po || po.status !== "DRAFT") throw new Error("Only draft orders can be edited");
}

export async function addPOItem(form: FormData) {
  await requireAdmin();
  const orderId = Number(form.get("orderId"));
  const productId = Number(form.get("productId"));
  const entered = Math.max(1, Math.floor(Number(form.get("quantity") || 1)));
  await assertDraft(orderId);
  const p = await prisma.product.findUnique({ where: { id: productId } });
  if (!p) return;
  // "alt" = quantity typed in the product's bigger unit (e.g. ton), stored in the base unit
  const quantity = form.get("uom") === "alt" && p.altUnit && p.altFactor && p.altFactor > 1 ? entered * p.altFactor : entered;
  const existing = await prisma.purchaseOrderItem.findFirst({ where: { orderId, productId } });
  if (existing) await prisma.purchaseOrderItem.update({ where: { id: existing.id }, data: { quantity: existing.quantity + quantity } });
  else await prisma.purchaseOrderItem.create({ data: { orderId, productId, quantity, unitCost: p.costPrice } });
  revalidatePath(`/purchase-orders/${orderId}`);
}

export async function updatePOItems(form: FormData) {
  await requireAdmin();
  const orderId = Number(form.get("orderId"));
  await assertDraft(orderId);
  const supplierId = Number(form.get("supplierId") || 0) || null;
  const note = String(form.get("note") || "").trim() || null;
  await prisma.purchaseOrder.update({ where: { id: orderId }, data: { supplierId, note } });
  const items = await prisma.purchaseOrderItem.findMany({ where: { orderId } });
  for (const i of items) {
    const q = Math.floor(Number(form.get(`qty_${i.id}`)));
    const c = Number(form.get(`cost_${i.id}`));
    if (!q || q < 1) await prisma.purchaseOrderItem.delete({ where: { id: i.id } });
    else await prisma.purchaseOrderItem.update({ where: { id: i.id }, data: { quantity: q, unitCost: c >= 0 ? c : i.unitCost } });
  }
  revalidatePath(`/purchase-orders/${orderId}`);
}

export async function setPOStatus(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const status = String(form.get("status"));
  const po = await prisma.purchaseOrder.findUnique({ where: { id }, include: { items: { include: { product: true } }, supplier: true } });
  if (!po) return;

  if (status === "ORDERED" && po.status === "DRAFT" && po.items.length) {
    await prisma.purchaseOrder.update({ where: { id }, data: { status: "ORDERED", orderedAt: new Date() } });
  } else if (status === "RECEIVED" && (po.status === "ORDERED" || po.status === "DRAFT")) {
    // add everything on the order to stock
    await prisma.$transaction([
      ...po.items.flatMap((i) => [
        prisma.stockEntry.create({
          data: { productId: i.productId, quantity: i.quantity, unitCost: i.unitCost, supplier: po.supplier?.name ?? null, supplierId: po.supplierId, note: po.poNo, purchaseOrderId: po.id },
        }),
        prisma.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } }),
      ]),
      prisma.purchaseOrder.update({ where: { id }, data: { status: "RECEIVED", receivedAt: new Date() } }),
    ]);
  } else if (status === "CANCELLED" && po.status !== "RECEIVED") {
    await prisma.purchaseOrder.update({ where: { id }, data: { status: "CANCELLED" } });
  }
  refreshData();
}

export async function deletePO(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const po = await prisma.purchaseOrder.findUnique({ where: { id } });
  if (po && po.status !== "RECEIVED") await prisma.purchaseOrder.delete({ where: { id } });
  refreshData();
  redirect("/purchase-orders");
}
