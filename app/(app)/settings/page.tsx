import { CheckCircle2, Download, ShieldAlert } from "lucide-react";
import { ClearTransactionsForm, DeleteCustomersForm, DeleteProductsForm, ZeroStockForm } from "@/components/ResetDataForms";
import Notice from "@/components/Notice";
import SettingsForm from "@/components/SettingsForm";
import { PageHeader } from "@/components/ui";
import { requireAdmin } from "@/lib/session";
import { masterCounts, stockCounts, transactionCounts } from "@/lib/reset";
import { getSettings, SETTING_FIELDS } from "@/lib/settings";
import { num } from "@/lib/format";

export default async function SettingsPage() {
  await requireAdmin();
  const [values, tx, master, stock] = await Promise.all([getSettings(), transactionCounts(), masterCounts(), stockCounts()]);
  const totalTx = tx.reduce((a, r) => a + r.count, 0);
  const kept = [
    `${num(master.products)} products and their current stock`,
    `${num(master.categories)} categories and ${num(master.brands)} brands`,
    `${num(master.suppliers)} suppliers`,
    `${num(master.customers)} saved customers (customers on bills are saved first)`,
    `${num(master.users)} logins, and these shop settings`,
  ];
  return (
    <>
      <PageHeader title="Shop settings" subtitle="Shown on invoices, purchase orders and WhatsApp messages" />
      <div className="space-y-6">
        <SettingsForm fields={SETTING_FIELDS} values={values} />

        <section id="reset" className="card max-w-3xl overflow-hidden">
          <div className="flex items-start gap-3 border-b border-black/5 bg-red-50/60 p-5">
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
            <div>
              <h2 className="font-semibold">Reset data – start fresh</h2>
              <p className="text-sm text-ink-2">Clear sample or old figures and enter your real business from today. Only the owner can do this, and nothing is ever reset automatically.</p>
            </div>
          </div>

          <div className="space-y-6 p-5">
            <div>
              <h3 className="text-sm font-semibold">Step 1 · Download a backup</h3>
              <p className="mb-2 text-xs text-ink-2">Keep a copy before deleting anything.</p>
              <div className="flex flex-wrap gap-2">
                <a href="/api/backup" className="btn-primary"><Download className="h-4 w-4" /> Full backup (JSON)</a>
                <a href="/api/export/sales" className="btn-ghost"><Download className="h-4 w-4" /> Sales (Excel CSV)</a>
                <a href="/api/export/products" className="btn-ghost"><Download className="h-4 w-4" /> Stock list (Excel CSV)</a>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold">Step 2 · Clear transactions</h3>
              <div className="mt-2 grid gap-4 sm:grid-cols-2">
                <div className="rounded-lg border border-red-200 p-3">
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-red-700">Will be deleted</div>
                  <ul className="space-y-1 text-sm">
                    {tx.map((r) => (
                      <li key={r.label} className="flex justify-between gap-2"><span>{r.label}</span><span className="tabular font-medium">{num(r.count)}</span></li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg border border-emerald-200 p-3">
                  <div className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-emerald-700">Will be kept</div>
                  <ul className="space-y-1 text-sm">
                    {kept.map((k) => <li key={k} className="flex gap-1.5"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />{k}</li>)}
                  </ul>
                </div>
              </div>
              <p className="my-3 text-xs text-ink-2">After this, the dashboard shows zero sales and dues; stock value shows the stock you have now. Bill numbers start again from INV-000001.</p>
              {totalTx > 0 ? <ClearTransactionsForm total={totalTx} /> : <Notice tone="success">No transactions left – the shop is starting fresh. New bills start from INV-000001.</Notice>}
            </div>

            <div className="border-t border-black/5 pt-5">
              <h3 className="text-sm font-semibold">Optional · Set all stock to zero</h3>
              <p className="mb-3 text-xs text-ink-2">
                A separate step, only if the stock quantities are sample figures. Sets the stock of all {num(master.products)} products to 0
                ({num(stock.withStock)} now have stock, {num(stock.units)} units in total) and clears the opening balance of {num(stock.suppliersWithOpening)} supplier{stock.suppliersWithOpening === 1 ? "" : "s"}.
                Products are not deleted. Then enter your real stock with Stock In.
              </p>
              <ZeroStockForm />
            </div>

            <div className="border-t border-black/5 pt-5">
              <h3 className="text-sm font-semibold">Optional · Delete all products</h3>
              <p className="mb-3 text-xs text-ink-2">
                Only if the products themselves are sample items. Deletes all {num(master.products)} products, so Total products becomes 0.
                Categories, brands, suppliers, customers, logins and settings stay. Works only after step 2, when there are no bills.
              </p>
              {master.products > 0 ? <DeleteProductsForm count={master.products} /> : <Notice tone="success">No products – add your real products from Products → Add product.</Notice>}
            </div>

            <div className="border-t border-black/5 pt-5">
              <h3 className="text-sm font-semibold">Optional · Delete saved customers</h3>
              <p className="mb-3 text-xs text-ink-2">
                Deletes the {num(master.customers)} saved customer{master.customers === 1 ? "" : "s"} (e.g. sample names kept by step 2). Customers on bills that still exist keep showing on the Customers page.
              </p>
              {master.customers > 0 ? <DeleteCustomersForm count={master.customers} /> : <Notice tone="success">No saved customers.</Notice>}
            </div>
          </div>
        </section>
      </div>
    </>
  );
}
