"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { refreshCachesOnly, refreshData } from "@/lib/cache";

export type CatState = { error?: string; ok?: string } | null;

async function add(name: string, parentId: number | null): Promise<CatState> {
  if (!name) return { error: "Enter a name" };
  const exists = await prisma.category.findFirst({ where: { name: { equals: name, mode: "insensitive" }, parentId } });
  if (exists) return { error: `"${name}" already exists` };
  await prisma.category.create({ data: { name, parentId } });
  refreshCachesOnly();
  return { ok: `Added "${name}"` };
}

export async function createCategory(_: CatState, form: FormData): Promise<CatState> {
  await requireAdmin();
  return add(String(form.get("name") || "").trim(), Number(form.get("parentId") || 0) || null);
}

export async function renameCategory(_: CatState, form: FormData): Promise<CatState> {
  await requireAdmin();
  const id = Number(form.get("id"));
  const name = String(form.get("name") || "").trim();
  if (!name) return { error: "Name cannot be empty" };
  const cat = await prisma.category.findUnique({ where: { id } });
  if (!cat) return { error: "Category not found" };
  const dup = await prisma.category.findFirst({ where: { name: { equals: name, mode: "insensitive" }, parentId: cat.parentId, NOT: { id } } });
  if (dup) return { error: `"${name}" already exists` };
  await prisma.category.update({ where: { id }, data: { name } });
  refreshCachesOnly();
  return { ok: "Saved" };
}

export async function deleteCategory(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const used = await prisma.product.count({ where: { OR: [{ categoryId: id }, { category: { parentId: id } }] } });
  if (used === 0) await prisma.category.delete({ where: { id } });
  refreshData();
}
