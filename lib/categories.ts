import { prisma } from "./prisma";

/** Main categories with their sub-categories, for selects and filters. */
export async function getCategoryTree() {
  return prisma.category.findMany({
    where: { parentId: null },
    orderBy: { name: "asc" },
    include: { children: { orderBy: { name: "asc" }, include: { _count: { select: { products: true } } } }, _count: { select: { products: true } } },
  });
}
export type CategoryTree = Awaited<ReturnType<typeof getCategoryTree>>;

/** The four starting categories, shown first in this order. */
export const DEFAULT_CATEGORIES = ["Cement", "Steel & Rods (TMT Bars)", "Furniture", "Miscellaneous"];
export const DEFAULT_UNITS = ["Bag", "Piece", "Ton", "Kg", "Cubic Feet", "Cubic Metre", "Bundle"];

const rank = (name: string) => {
  const i = DEFAULT_CATEGORIES.indexOf(name);
  return i < 0 ? DEFAULT_CATEGORIES.length : i;
};

/** Flat category list with brand suggestions, defaults first. */
export async function getCategoryOptions(opts: { includeInactive?: boolean } = {}) {
  const cats = await prisma.category.findMany({
    where: opts.includeInactive ? {} : { active: true },
    include: { brands: { orderBy: { name: "asc" } }, parent: true, _count: { select: { products: true } } },
  });
  return cats
    .map((c) => ({
      id: c.id,
      name: c.parent ? `${c.parent.name} › ${c.name}` : c.name,
      active: c.active,
      products: c._count.products,
      // "Other" goes last
      brands: c.brands.map((b) => ({ id: b.id, name: b.name })).sort((a, b) => Number(a.name === "Other") - Number(b.name === "Other")),
    }))
    .sort((a, b) => rank(a.name) - rank(b.name) || a.name.localeCompare(b.name));
}
export type CategoryOption = Awaited<ReturnType<typeof getCategoryOptions>>[number];

/** Units already used on products plus the standard list (for the unit box). */
export async function unitOptions() {
  const used = await prisma.product.findMany({ distinct: ["unit"], select: { unit: true } });
  const seen = new Set<string>();
  return [...DEFAULT_UNITS, ...used.map((u) => u.unit)].filter((u) => {
    const k = u.trim().toLowerCase();
    if (!k || seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
