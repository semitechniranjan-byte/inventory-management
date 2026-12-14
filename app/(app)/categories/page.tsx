import CategoryManager from "@/components/CategoryManager";
import { PageHeader } from "@/components/ui";
import { getCategoryTree } from "@/lib/categories";

export default async function Categories() {
  const tree = await getCategoryTree();
  const data = tree.map((c) => ({
    id: c.id,
    name: c.name,
    count: c._count.products,
    total: c._count.products + c.children.reduce((a, s) => a + s._count.products, 0),
    children: c.children.map((s) => ({ id: s.id, name: s.name, count: s._count.products })),
  }));
  return (
    <>
      <PageHeader title="Categories" subtitle="Main categories and their sub-categories – e.g. Construction › Iron, Cement · Furniture › Sofa, Bed, Table, Chair" />
      <CategoryManager tree={data} />
    </>
  );
}
