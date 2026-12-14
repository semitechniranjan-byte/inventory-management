import UserForm from "@/components/UserForm";
import { PageHeader } from "@/components/ui";
import { deleteUser, resetPassword, toggleUser, updateUser } from "@/app/actions/users";
import ConfirmButton from "@/components/ConfirmButton";
import { Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { date } from "@/lib/format";

export default async function Users() {
  const [users, billed] = await Promise.all([
    prisma.user.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.sale.groupBy({ by: ["createdBy"], _count: true, where: { createdAt: { gte: new Date(Date.now() - 30 * 86400000) } } }),
  ]);
  const bills = new Map(billed.map((b) => [b.createdBy, b._count]));
  return (
    <>
      <PageHeader title="Staff & users" subtitle="Give each salesperson their own login. Staff cannot see profit, reports or settings, or cancel bills." />
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="card overflow-x-auto">
          <table className="w-full min-w-[620px]">
            <thead className="border-b border-black/5 bg-slate-50">
              <tr><th className="th">User</th><th className="th">Role</th><th className="th text-right">Bills (30d)</th><th className="th">Reset password</th><th className="th" /></tr>
            </thead>
            <tbody className="divide-y divide-black/5">
              <tr className="bg-slate-50/50">
                <td className="td"><div className="font-medium">Owner</div><div className="text-xs text-ink-2">{process.env.ADMIN_EMAIL} · set in hosting settings</div></td>
                <td className="td"><span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs text-[#1757ac]">Admin</span></td>
                <td className="td tabular text-right">{bills.get("Owner") ?? 0}</td>
                <td className="td" colSpan={2} />
              </tr>
              {users.map((u) => (
                <tr key={u.id} className={u.active ? "" : "opacity-50"}>
                  <td className="td">
                    <div className="font-medium">{u.name}</div><div className="text-xs text-ink-2">{u.email} · since {date(u.createdAt)}</div>
                    <details className="mt-1">
                      <summary className="inline-flex cursor-pointer list-none items-center gap-1 text-xs text-brand"><Pencil className="h-3 w-3" /> Edit</summary>
                      <form action={updateUser} className="mt-2 flex flex-wrap gap-1.5">
                        <input type="hidden" name="id" value={u.id} />
                        <input name="name" defaultValue={u.name} className="input w-36 py-1 text-xs" aria-label="Name" />
                        <select name="role" defaultValue={u.role} className="input w-24 py-1 text-xs" aria-label="Role"><option value="STAFF">Staff</option><option value="ADMIN">Admin</option></select>
                        <button className="btn-primary px-2.5 py-1 text-xs">Save</button>
                      </form>
                    </details>
                  </td>
                  <td className="td"><span className={`rounded-full px-2 py-0.5 text-xs ${u.role === "ADMIN" ? "bg-brand/10 text-[#1757ac]" : "bg-slate-100"}`}>{u.role === "ADMIN" ? "Admin" : "Staff"}</span></td>
                  <td className="td tabular text-right">{bills.get(u.name) ?? 0}</td>
                  <td className="td">
                    <form action={resetPassword} className="flex gap-1">
                      <input type="hidden" name="id" value={u.id} />
                      <input name="password" minLength={6} placeholder="new password" className="input w-32 py-1 text-xs" />
                      <button className="text-xs text-brand hover:underline">Set</button>
                    </form>
                  </td>
                  <td className="td whitespace-nowrap text-right">
                    <form action={toggleUser} className="inline"><input type="hidden" name="id" value={u.id} /><button className="text-xs text-ink-2 hover:underline">{u.active ? "Disable" : "Enable"}</button></form>
                    <form action={deleteUser} className="ml-3 inline"><input type="hidden" name="id" value={u.id} /><ConfirmButton message={`Delete login for ${u.name}? Their old bills are kept.`} className="text-xs text-red-600 hover:underline">Delete</ConfirmButton></form>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <UserForm />
      </div>
    </>
  );
}
