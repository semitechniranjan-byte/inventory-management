import Link from "next/link";
import CategoryAddForm from "@/components/CategoryAddForm";
import { PageHeader } from "@/components/ui";
import { deleteCategory, renameCategory } from "@/app/actions/categories";
import { getCategoryTree } from "@/lib/categories";

function Row({ id, name, count, isMain }: { id: number; name: string; count: number; isMain?: boolean }) {
  return (
    <div className={`flex items-center gap-2 ${isMain ? "" : "pl-6"}`}>
      <form action={renameCategory} className="flex flex-1 items-center gap-2">
        <input type="hidden" name="id" value={id} />
        <input name="name" defaultValue={name} className={`input max-w-xs py-1.5 ${isMain ? "font-semibold" : ""}`} aria-label="Category name" />
        <button className="text-xs text-brand hover:underline">Save</button>
      </form>
      <Link href={`/products?cat=${id}`} className="text-xs text-ink-2 hover:underline">{count} products</Link>
      {count === 0 && (
        <form action={deleteCategory}>
          <input type="hidden" name="id" value={id} />
          <button className="text-xs text-red-600 hover:underline">Delete</button>
        </form>
      )}
    </div>
  );
}

export default async function Categories() {
  const tree = await getCategoryTree();
  return (
    <>
      <PageHeader title="Categories" subtitle="Main categories (e.g. Furniture) and sub-categories (e.g. Sofa, Bed, Table, Chair)" />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="space-y-3">
          {tree.map((c) => {
            const total = c._count.products + c.children.reduce((a, s) => a + s._count.products, 0);
            return (
              <div key={c.id} className="card space-y-2 p-4">
                <Row id={c.id} name={c.name} count={total} isMain />
                {c.children.map((s) => <Row key={s.id} id={s.id} name={s.name} count={s._count.products} />)}
                {!c.children.length && <p className="pl-6 text-xs text-ink-2">No sub-categories yet.</p>}
              </div>
            );
          })}
        </div>
        <div><CategoryAddForm parents={tree.map((c) => ({ id: c.id, name: c.name }))} /></div>
      </div>
    </>
  );
}
