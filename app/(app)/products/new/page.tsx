import ProductForm from "@/components/ProductForm";
import { PageHeader } from "@/components/ui";
import { getCategoryOptions, unitOptions } from "@/lib/categories";
import { prisma } from "@/lib/prisma";

export default async function NewProduct() {
  const [cats, units, suppliers] = await Promise.all([getCategoryOptions(), unitOptions(), prisma.supplier.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } })]);
  return (
    <>
      <PageHeader title="Add product" subtitle="Only the first box is needed – the rest is optional" />
      <ProductForm categories={cats} units={units} suppliers={suppliers} />
    </>
  );
}
