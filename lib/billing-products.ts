import { prisma } from "./prisma";
import { photoUrl } from "./photo";

/** Products in the shape the billing / quotation screen needs. */
export async function billingProducts() {
  const products = await prisma.product.findMany({
    where: { active: true },
    include: { category: { include: { parent: true } } },
    orderBy: { name: "asc" },
  });
  return products.map((p) => ({
    id: p.id, name: p.name, sku: p.sku, barcode: p.barcode, brand: p.brand, unit: p.unit, stock: p.stock,
    altUnit: p.altUnit && p.altFactor && p.altFactor > 1 ? p.altUnit : null,
    altFactor: p.altUnit && p.altFactor && p.altFactor > 1 ? p.altFactor : null,
    sellPrice: Number(p.sellPrice), gstRate: Number(p.gstRate),
    serialTracked: false,
    photo: photoUrl(p),
    category: p.category.parent ? `${p.category.parent.name} › ${p.category.name}` : p.category.name,
  }));
}
