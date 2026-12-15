import SaleForm from "@/components/SaleForm";
import { PageHeader } from "@/components/ui";
import { prisma } from "@/lib/prisma";
import { photoUrl } from "@/lib/photo";

export default async function NewSale() {
  const products = await prisma.product.findMany({
    where: { active: true },
    include: { category: { include: { parent: true } } },
    orderBy: { name: "asc" },
  });
  return (
    <>
      <PageHeader title="New sale" subtitle="Stock is reduced automatically when the sale is completed" />
      <SaleForm
        products={products.map((p) => ({
          id: p.id, name: p.name, sku: p.sku, barcode: p.barcode, brand: p.brand, unit: p.unit, stock: p.stock,
          sellPrice: Number(p.sellPrice), gstRate: Number(p.gstRate),
          serialTracked: false,
          photo: photoUrl(p),
          category: p.category.parent ? `${p.category.parent.name} › ${p.category.name}` : p.category.name,
        }))}
      />
    </>
  );
}
