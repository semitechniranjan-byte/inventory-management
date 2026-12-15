import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/ui";
import { ImportForm, PercentForm, PriceTable } from "@/components/PriceForms";
import { prisma } from "@/lib/prisma";
import { photoUrl } from "@/lib/photo";

export default async function Prices() {
  const [products, cats] = await Promise.all([
    prisma.product.findMany({ where: { active: true }, include: { category: { include: { parent: true } } }, orderBy: [{ categoryId: "asc" }, { name: "asc" }] }),
    prisma.category.findMany({ orderBy: [{ parentId: "asc" }, { name: "asc" }], include: { parent: true } }),
  ]);
  return (
    <>
      <PageHeader title="Update prices" subtitle="Change cost and selling prices of many products at once" actions={<Link href="/products" className="btn-ghost"><ArrowLeft className="h-4 w-4" /> Products</Link>} />
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_320px]">
        <PriceTable
          rows={products.map((p) => ({
            id: p.id, name: p.name, sku: p.sku, unit: p.unit, photo: photoUrl(p),
            category: p.category.parent ? `${p.category.parent.name} › ${p.category.name}` : p.category.name,
            cost: Number(p.costPrice), sell: Number(p.sellPrice),
          }))}
        />
        <div className="space-y-4 lg:sticky lg:top-4">
          <PercentForm categories={cats.map((c) => ({ id: c.id, name: c.parent ? `${c.parent.name} › ${c.name}` : c.name }))} />
          <ImportForm />
        </div>
      </div>
    </>
  );
}
