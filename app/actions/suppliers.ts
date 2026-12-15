"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { redirect } from "next/navigation";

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
    openingBalance: Math.max(0, Math.round((Number(form.get("openingBalance")) || 0) * 100) / 100),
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

export type PayState = { error?: string; ok?: string } | null;

/** Record money paid to a supplier. */
export async function addSupplierPayment(_: PayState, form: FormData): Promise<PayState> {
  const session = await requireAdmin();
  const supplierId = Number(form.get("supplierId"));
  const amount = Math.round((Number(form.get("amount")) || 0) * 100) / 100;
  if (!(amount > 0)) return { error: "Enter the amount paid" };
  const sup = await prisma.supplier.findUnique({ where: { id: supplierId } });
  if (!sup) return { error: "Supplier not found" };
  await prisma.supplierPayment.create({
    data: { supplierId, amount, mode: String(form.get("mode") || "Cash"), note: String(form.get("note") || "").trim() || null, createdBy: session.name },
  });
  revalidatePath(`/suppliers/${supplierId}`);
  revalidatePath("/suppliers");
  return { ok: "Payment saved" };
}

export async function deleteSupplierPayment(form: FormData) {
  await requireAdmin();
  const p = await prisma.supplierPayment.delete({ where: { id: Number(form.get("id")) } });
  revalidatePath("/suppliers");
  redirect(`/suppliers/${p.supplierId}`);
}
