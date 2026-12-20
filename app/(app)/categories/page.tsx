import CategoryManager from "@/components/CategoryManager";
import { PageHeader } from "@/components/ui";
import { getCategoryOptions } from "@/lib/categories";

export default async function Categories() {
  const categories = await getCategoryOptions({ includeInactive: true });
  return (
    <>
      <PageHeader title="Categories & brands" subtitle="Add a category when the business grows – no code changes needed" />
      <CategoryManager categories={categories} />
    </>
  );
}
