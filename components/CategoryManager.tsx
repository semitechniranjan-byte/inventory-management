"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { Check, FolderOpen, Pencil, Plus, Tag, Trash2, X } from "lucide-react";
import { createCategory, deleteCategory, renameCategory } from "@/app/actions/categories";
import ConfirmButton from "@/components/ConfirmButton";
import Notice from "@/components/Notice";

type Sub = { id: number; name: string; count: number };
type Main = { id: number; name: string; count: number; total: number; children: Sub[] };

const iconBtn = "inline-flex h-8 w-8 items-center justify-center rounded-md text-ink-2 hover:bg-slate-100 hover:text-ink disabled:cursor-not-allowed disabled:opacity-30";

function EditableName({ id, name, big }: { id: number; name: string; big?: boolean }) {
  const [editing, setEditing] = useState(false);
  const router = useRouter();
  const [state, action, pending] = useActionState(async (prev: Awaited<ReturnType<typeof renameCategory>>, fd: FormData) => {
    const r = await renameCategory(prev, fd);
    if (r?.ok) { setEditing(false); router.refresh(); }
    return r;
  }, null);
  if (!editing)
    return (
      <div className="flex min-w-0 items-center gap-1">
        <span className={`truncate ${big ? "text-base font-semibold" : "text-sm"}`}>{name}</span>
        <button type="button" onClick={() => setEditing(true)} className={iconBtn} title="Rename" aria-label={`Rename ${name}`}>
          <Pencil className="h-3.5 w-3.5" />
        </button>
      </div>
    );
  return (
    <form action={action} className="flex min-w-0 flex-1 items-center gap-1">
      <input type="hidden" name="id" value={id} />
      <input name="name" defaultValue={name} autoFocus className="input py-1.5" aria-label="Category name" />
      <button className={`${iconBtn} text-[#006c10]`} disabled={pending} title="Save" aria-label="Save"><Check className="h-4 w-4" /></button>
      <button type="button" onClick={() => setEditing(false)} className={iconBtn} title="Cancel" aria-label="Cancel"><X className="h-4 w-4" /></button>
      {state?.error && <span className="text-xs text-red-700">{state.error}</span>}
    </form>
  );
}

function DeleteBtn({ id, name, blocked }: { id: number; name: string; blocked?: string }) {
  return (
    <form action={deleteCategory}>
      <input type="hidden" name="id" value={id} />
      <ConfirmButton
        message={`Delete "${name}"?`}
        className={`${iconBtn} hover:bg-red-50 hover:text-red-600`}
        title={blocked ?? `Delete ${name}`}
        disabled={!!blocked}
      >
        <Trash2 className="h-4 w-4" />
      </ConfirmButton>
    </form>
  );
}

function AddSub({ parentId, parentName }: { parentId: number; parentName: string }) {
  const [state, action, pending] = useActionState(createCategory, null);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => { if (state?.ok) { ref.current?.reset(); router.refresh(); } }, [state, router]);
  return (
    <form ref={ref} action={action} className="border-t border-black/5 p-3">
      <input type="hidden" name="parentId" value={parentId} />
      <div className="flex gap-2">
        <input name="name" required placeholder={`New sub-category in ${parentName}`} className="input py-1.5" />
        <button className="btn-ghost whitespace-nowrap py-1.5" disabled={pending}><Plus className="h-4 w-4" /> Add</button>
      </div>
      {state?.error && <p className="mt-1 text-xs text-red-700">{state.error}</p>}
    </form>
  );
}

function AddMain() {
  const [state, action, pending] = useActionState(createCategory, null);
  const ref = useRef<HTMLFormElement>(null);
  const router = useRouter();
  useEffect(() => { if (state?.ok) { ref.current?.reset(); router.refresh(); } }, [state, router]);
  return (
    <form ref={ref} action={action} className="card space-y-3 p-4">
      <div>
        <h2 className="font-semibold">Add main category</h2>
        <p className="text-xs text-ink-2">e.g. Construction, Furniture, Paints, Hardware</p>
      </div>
      <input name="name" required placeholder="Category name" className="input" />
      {state?.error && <Notice tone="error">{state.error}</Notice>}
      {state?.ok && <Notice tone="success">{state.ok}</Notice>}
      <button className="btn-primary w-full" disabled={pending}><Plus className="h-4 w-4" /> Add category</button>
    </form>
  );
}

export default function CategoryManager({ tree }: { tree: Main[] }) {
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_300px]">
      <div className="grid content-start gap-4 md:grid-cols-2">
        {tree.map((c) => (
          <section key={c.id} className="card flex flex-col overflow-hidden">
            <header className="flex items-start gap-3 border-b border-black/5 bg-slate-50/70 p-3">
              <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand/10 text-[#1757ac]">
                <FolderOpen className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0 flex-1">
                <EditableName id={c.id} name={c.name} big />
                <div className="text-xs text-ink-2">
                  <Link href={`/products?cat=${c.id}`} className="hover:underline">{c.total} products</Link> · {c.children.length} sub-categories
                </div>
              </div>
              <DeleteBtn
                id={c.id}
                name={c.name}
                blocked={c.total > 0 ? "Has products – move or delete them first" : c.children.length ? "Delete its sub-categories first" : undefined}
              />
            </header>
            <ul className="flex-1 divide-y divide-black/5">
              {c.children.map((s) => (
                <li key={s.id} className="flex items-center gap-2 px-3 py-1.5">
                  <Tag className="h-3.5 w-3.5 shrink-0 text-ink-2" aria-hidden />
                  <div className="min-w-0 flex-1"><EditableName id={s.id} name={s.name} /></div>
                  <Link href={`/products?cat=${s.id}`} className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-0.5 text-xs text-ink-2 hover:bg-slate-200">
                    {s.count} products
                  </Link>
                  <DeleteBtn id={s.id} name={s.name} blocked={s.count > 0 ? "Has products – move or delete them first" : undefined} />
                </li>
              ))}
              {!c.children.length && <li className="px-3 py-3 text-xs text-ink-2">No sub-categories yet.</li>}
            </ul>
            <AddSub parentId={c.id} parentName={c.name} />
          </section>
        ))}
        {!tree.length && <div className="card p-8 text-center text-sm text-ink-2 md:col-span-2">No categories yet – add your first one.</div>}
      </div>
      <div className="space-y-3">
        <AddMain />
        <p className="px-1 text-xs text-ink-2">
          A category can only be deleted when it has no products. Rename with the pencil icon – products keep their category.
        </p>
      </div>
    </div>
  );
}
