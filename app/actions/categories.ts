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

/** Hide a category from new products (its products and history stay), or show it again. */
export async function toggleCategory(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const cat = await prisma.category.findUnique({ where: { id } });
  if (cat) await prisma.category.update({ where: { id }, data: { active: !cat.active } });
  refreshData();
}

/** Delete only an unused category – one with products (and so sales) can only be deactivated. */
export async function deleteCategory(form: FormData) {
  await requireAdmin();
  const id = Number(form.get("id"));
  const used = await prisma.product.count({ where: { OR: [{ categoryId: id }, { category: { parentId: id } }] } });
  if (used === 0) await prisma.category.delete({ where: { id } });
  refreshData();
}

export async function addBrand(_: CatState, form: FormData): Promise<CatState> {
  await requireAdmin();
  const categoryId = Number(form.get("categoryId"));
  const name = String(form.get("name") || "").trim();
  if (!name) return { error: "Enter a brand name" };
  const dup = await prisma.brand.findFirst({ where: { categoryId, name: { equals: name, mode: "insensitive" } } });
  if (dup) return { error: `"${name}" is already in the list` };
  await prisma.brand.create({ data: { name, categoryId } });
  refreshCachesOnly();
  return { ok: `Added "${name}"` };
}

/** Removes the suggestion only – products keep the brand name they have. */
export async function deleteBrand(form: FormData) {
  await requireAdmin();
  await prisma.brand.deleteMany({ where: { id: Number(form.get("id")) } });
  refreshData();
}
