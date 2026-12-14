"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";

export type CatState = { error?: string; ok?: string } | null;

export async function createCategory(_: CatState, form: FormData): Promise<CatState> {
  await requireAdmin();
  const name = String(form.get("name") || "").trim();
  const parentId = Number(form.get("parentId") || 0) || null;
  if (!name) return { error: "Enter a name" };
  const exists = await prisma.category.findFirst({ where: { name: { equals: name, mode: "insensitive" }, parentId } });
  if (exists) return { error: `"${name}" already exists` };
  await prisma.category.create({ data: { name, parentId } });
  revalidatePath("/", "layout");
  return { ok: `Added "${name}"` };
}

export async function renameCategory(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const name = String(form.get("name") || "").trim();
  if (name) await prisma.category.update({ where: { id }, data: { name } });
  revalidatePath("/", "layout");
}

export async function deleteCategory(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const used = await prisma.product.count({ where: { OR: [{ categoryId: id }, { category: { parentId: id } }] } });
  if (used === 0) await prisma.category.delete({ where: { id } });
  revalidatePath("/", "layout");
}
