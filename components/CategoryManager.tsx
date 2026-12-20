"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useRef, useState } from "react";
import { Check, EyeOff, Eye, Pencil, Plus, Trash2, X } from "lucide-react";
import { addBrand, createCategory, deleteBrand, deleteCategory, renameCategory, toggleCategory, type CatState } from "@/app/actions/categories";
import ConfirmButton from "@/components/ConfirmButton";
import Notice from "@/components/Notice";
import type { CategoryOption } from "@/lib/categories";

const iconBtn = "inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-2 hover:bg-slate-100 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30";

/** useActionState that refreshes the page after a successful save. */
function useRefreshingAction(fn: (prev: CatState, fd: FormData) => Promise<CatState>, onOk?: () => void) {
  const router = useRouter();
  return useActionState(async (prev: CatState, fd: FormData) => {
    const r = await fn(prev, fd);
    if (r?.ok) { onOk?.(); router.refresh(); }
    return r;
  }, null);
}

function CategoryName({ id, name }: { id: number; name: string }) {
  const [editing, setEditing] = useState(false);
  const [state, action, pending] = useRefreshingAction(renameCategory, () => setEditing(false));
  if (!editing)
    return (
      <div className="flex min-w-0 items-center gap-1">
        <h2 className="truncate font-semibold">{name}</h2>
        <button type="button" onClick={() => setEditing(true)} className={iconBtn} title="Rename" aria-label={`Rename ${name}`}>
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  return (
    <form action={action} className="flex min-w-0 flex-1 flex-wrap items-center gap-1">
      <input type="hidden" name="id" value={id} />
      <input name="name" defaultValue={name} autoFocus className="input min-w-0 flex-1 py-1.5" aria-label="Category name" />
      <button className={`${iconBtn} text-emerald-700`} disabled={pending} title="Save" aria-label="Save"><Check className="h-4 w-4" /></button>
      <button type="button" onClick={() => setEditing(false)} className={iconBtn} title="Cancel" aria-label="Cancel"><X className="h-4 w-4" /></button>
      {state?.error && <span className="w-full text-xs text-red-700">{state.error}</span>}
    </form>
  );
}

function AddBrand({ categoryId }: { categoryId: number }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useRefreshingAction(addBrand, () => ref.current?.reset());
  return (
    <form ref={ref} action={action} className="mt-3">
      <input type="hidden" name="categoryId" value={categoryId} />
      <div className="flex gap-2">
        <input name="name" placeholder="Add a brand" className="input py-1.5" aria-label="New brand name" />
        <button className="btn-ghost shrink-0 px-3 py-1.5" disabled={pending}><Plus className="h-4 w-4" /> Add</button>
      </div>
      {state?.error && <p className="mt-1 text-xs text-red-700">{state.error}</p>}
    </form>
  );
}

function CategoryCard({ c }: { c: CategoryOption }) {
  const blocked = c.products > 0 ? `Has ${c.products} product${c.products === 1 ? "" : "s"} – deactivate it instead` : undefined;
  return (
    <section className={`card flex flex-col p-4 ${c.active ? "" : "bg-slate-50"}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0 flex-1">
          <CategoryName id={c.id} name={c.name} />
          <div className="mt-0.5 flex items-center gap-2 text-xs text-ink-2">
            <Link href={`/products?cat=${c.id}`} className="hover:text-brand hover:underline">{c.products} product{c.products === 1 ? "" : "s"}</Link>
            {c.active
              ? <span className="rounded-full bg-emerald-50 px-2 py-0.5 font-medium text-emerald-700">Active</span>
              : <span className="rounded-full bg-slate-200 px-2 py-0.5 font-medium text-slate-600">Inactive</span>}
          </div>
        </div>
        <div className="flex shrink-0 items-center">
          <form action={toggleCategory}>
            <input type="hidden" name="id" value={c.id} />
            <button className={iconBtn} title={c.active ? "Deactivate (hide from new products)" : "Activate"} aria-label={c.active ? `Deactivate ${c.name}` : `Activate ${c.name}`}>
              {c.active ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </form>
          <form action={deleteCategory}>
            <input type="hidden" name="id" value={c.id} />
            <ConfirmButton message={`Delete "${c.name}"?`} className={`${iconBtn} hover:bg-red-50 hover:text-red-600`} title={blocked ?? `Delete ${c.name}`} disabled={!!blocked}>
              <Trash2 className="h-4 w-4" />
            </ConfirmButton>
          </form>
        </div>
      </div>

      <div className="mt-3 border-t border-black/5 pt-3">
        <div className="mb-2 text-xs font-medium uppercase tracking-wide text-ink-2">Brands</div>
        {c.brands.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {c.brands.map((b) => (
              <li key={b.id} className="inline-flex items-center gap-0.5 rounded-full border border-black/10 bg-white py-0.5 pl-2.5 pr-1 text-xs">
                {b.name}
                <form action={deleteBrand}>
                  <input type="hidden" name="id" value={b.id} />
                  <button className="rounded-full p-0.5 text-ink-2 hover:bg-red-50 hover:text-red-600" title={`Remove ${b.name} from the list`} aria-label={`Remove brand ${b.name}`}><X className="h-3 w-3" /></button>
                </form>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-ink-2">No brand list – type any brand name when adding a product.</p>
        )}
        <AddBrand categoryId={c.id} />
      </div>
    </section>
  );
}

export default function CategoryManager({ categories }: { categories: CategoryOption[] }) {
  const ref = useRef<HTMLFormElement>(null);
  const [state, action, pending] = useRefreshingAction(createCategory, () => ref.current?.reset());
  return (
    <>
      <form ref={ref} action={action} className="card mb-4 flex flex-wrap items-end gap-3 p-4">
        <div className="min-w-56 flex-1">
          <label className="label" htmlFor="new-cat">New category</label>
          <input id="new-cat" name="name" placeholder="e.g. Sand, Bricks, Electrical" className="input" />
        </div>
        <button className="btn-primary" disabled={pending}><Plus className="h-4 w-4" /> Add category</button>
        {state?.error && <Notice tone="error" className="w-full">{state.error}</Notice>}
        {state?.ok && <Notice tone="success" className="w-full">{state.ok}</Notice>}
      </form>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {categories.map((c) => <CategoryCard key={c.id} c={c} />)}
      </div>
      <p className="mt-4 text-xs text-ink-2">
        A category with products cannot be deleted, so old bills and reports stay correct. Deactivate it instead: it is hidden when adding new products, and existing products keep working.
      </p>
    </>
  );
}
