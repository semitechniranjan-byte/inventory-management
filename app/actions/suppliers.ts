"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export type SupState = { error?: string; ok?: string } | null;

export async function saveSupplier(_: SupState, form: FormData): Promise<SupState> {
  await requireAdmin();
  const id = Number(form.get("id") || 0);
  const data = {
    name: String(form.get("name") || "").trim(),
    phone: String(form.get("phone") || "").trim() || null,
    email: String(form.get("email") || "").trim() || null,
    address: String(form.get("address") || "").trim() || null,
    gstin: String(form.get("gstin") || "").trim().toUpperCase() || null,
  };
  if (!data.name) return { error: "Supplier name is required" };
  const dup = await prisma.supplier.findFirst({ where: { name: { equals: data.name, mode: "insensitive" }, NOT: id ? { id } : undefined } });
  if (dup) return { error: "A supplier with this name already exists" };
  if (id) await prisma.supplier.update({ where: { id }, data });
  else await prisma.supplier.create({ data });
  revalidatePath("/suppliers");
  return { ok: id ? "Saved" : `Added ${data.name}` };
}

export async function deleteSupplier(form: FormData) {
  await requireAdmin();
  await prisma.supplier.delete({ where: { id: Number(form.get("id")) } });
  revalidatePath("/suppliers");
}
