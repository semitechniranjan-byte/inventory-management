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
