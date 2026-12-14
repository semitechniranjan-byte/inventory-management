import ProductForm from "@/components/ProductForm";
import { PageHeader } from "@/components/ui";
import { getCategoryTree } from "@/lib/categories";
import { prisma } from "@/lib/prisma";

export default async function NewProduct() {
  const [cats, count] = await Promise.all([getCategoryTree(), prisma.product.count()]);
  return (
    <>
      <PageHeader title="Add product" subtitle="Mobiles, tablets, laptops, construction material, furniture – anything you sell" />
      <ProductForm categories={cats} suggestedSku={`SKU-${String(count + 1001)}`} />
    </>
  );
}
