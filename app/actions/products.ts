"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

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
});

export type FormState = { error?: string } | null;

function parse(form: FormData) {
  const raw = Object.fromEntries(form.entries());
  const r = schema.safeParse(raw);
  if (!r.success) return { error: r.error.issues[0].message } as const;
  return { data: r.data } as const;
}

export async function saveProduct(_: FormState, form: FormData): Promise<FormState> {
  const id = Number(form.get("id") || 0);
  const r = parse(form);
  if ("error" in r) return { error: r.error };
  const { stock, brand, ...rest } = r.data;
  const data = { ...rest, brand: brand || null };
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
    if (typeof e === "object" && e && "code" in e && e.code === "P2002") return { error: "That SKU is already used by another product" };
    throw e;
  }
  revalidatePath("/", "layout");
  redirect("/products");
}

export async function deleteProduct(form: FormData) {
  const id = Number(form.get("id"));
  const sold = await prisma.saleItem.count({ where: { productId: id } });
  if (sold > 0) {
    // keep history intact – just hide the product
    await prisma.product.update({ where: { id }, data: { active: false } });
  } else {
    await prisma.product.delete({ where: { id } });
  }
  revalidatePath("/", "layout");
  redirect("/products");
}

export async function restoreProduct(form: FormData) {
  await prisma.product.update({ where: { id: Number(form.get("id")) }, data: { active: true } });
  revalidatePath("/", "layout");
}
