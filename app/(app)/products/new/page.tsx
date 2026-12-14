import ProductForm from "@/components/ProductForm";
import { PageHeader } from "@/components/ui";
import { getCategoryTree } from "@/lib/categories";
import { prisma } from "@/lib/prisma";

export default async function NewProduct() {
  const [cats, count, suppliers] = await Promise.all([getCategoryTree(), prisma.product.count(), prisma.supplier.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } })]);
  return (
    <>
      <PageHeader title="Add product" subtitle="Mobiles, tablets, laptops, construction material, furniture – anything you sell" />
      <ProductForm categories={cats} suppliers={suppliers} suggestedSku={`SKU-${String(count + 1001)}`} />
    </>
  );
}
