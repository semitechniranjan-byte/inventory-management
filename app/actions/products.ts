"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { refreshData } from "@/lib/cache";
import { MAX_PHOTO_CHARS } from "@/lib/photo";

const schema = z.object({
  name: z.string().trim().min(1, "Name is required"),
  sku: z.string().trim().min(1, "SKU is required"),
  brand: z.string().trim().optional(),
  categoryId: z.coerce.number().int().positive("Choose a category"),
  unit: z.string().trim().min(1).default("pcs"),
  costPrice: z.coerce.number().min(0, "Cost must be 0 or more"),
  sellPrice: z.coerce.number().min(0, "Price must be 0 or more"),
  stock: z.coerce.number().int().min(0).optional(),
  reorderLevel: z.coerce.number().int().min(0),
  leadTimeDays: z.coerce.number().int().min(0).max(365),
  gstRate: z.coerce.number().min(0).max(28),
  hsn: z.string().trim().optional(),
  barcode: z.string().trim().optional(),
  supplierId: z.coerce.number().int().optional(),
  altUnit: z.string().trim().optional(),
  altFactor: z.coerce.number().int().min(0).optional(),
});

export type FormState = { error?: string } | null;

function parse(form: FormData) {
  const raw = Object.fromEntries(form.entries());
  const r = schema.safeParse(raw);
  if (!r.success) return { error: r.error.issues[0].message } as const;
  return { data: r.data } as const;
}

export async function saveProduct(_: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const id = Number(form.get("id") || 0);
  const r = parse(form);
  if ("error" in r) return { error: r.error };
  const { stock, brand, hsn, barcode, supplierId, altUnit, altFactor, ...rest } = r.data;
  const useAlt = !!altUnit && !!altFactor && altFactor > 1;
  if (altUnit && !useAlt) return { error: "For the bigger unit, enter how many base units it holds (2 or more)" };
  if (useAlt && altUnit.toLowerCase() === rest.unit.toLowerCase()) return { error: "The bigger unit must be different from the base unit" };
  const photoIn = String(form.get("photo") || "");
  if (photoIn && (!/^data:image\/(jpeg|png|webp);base64,/.test(photoIn) || photoIn.length > MAX_PHOTO_CHARS)) return { error: "Photo is too large or not an image" };
  const photo = photoIn
    ? { photo: photoIn, photoUpdatedAt: new Date() }
    : form.get("removePhoto") === "1"
      ? { photo: null, photoUpdatedAt: null }
      : {};
  const data = { ...rest, ...photo, brand: brand || null, hsn: hsn || null, barcode: barcode || null, supplierId: supplierId || null, altUnit: useAlt ? altUnit : null, altFactor: useAlt ? altFactor : null };
  try {
    if (id) {
      await prisma.product.update({ where: { id }, data });
    } else {
      await prisma.$transaction(async (tx) => {
        const p = await tx.product.create({ data: { ...data, stock: stock ?? 0 } });
        if (stock) {
          await tx.stockEntry.create({ data: { productId: p.id, quantity: stock, unitCost: data.costPrice, note: "Opening stock" } });
        }
      });
    }
  } catch (e: unknown) {
    if (typeof e === "object" && e && "code" in e && e.code === "P2002") return { error: "That SKU or barcode is already used by another product" };
    throw e;
  }
  refreshData();
  redirect("/products");
}

export async function deleteProduct(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const sold = await prisma.saleItem.count({ where: { productId: id } });
  if (sold > 0) {
    // keep history intact – just hide the product
    await prisma.product.update({ where: { id }, data: { active: false } });
  } else {
    await prisma.product.delete({ where: { id } });
  }
  refreshData();
  redirect("/products");
}

export async function restoreProduct(form: FormData) {
  await requireAdmin();
  await prisma.product.update({ where: { id: Number(form.get("id")) }, data: { active: true } });
  refreshData();
}
