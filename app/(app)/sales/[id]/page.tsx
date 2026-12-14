import Link from "next/link";
import { notFound } from "next/navigation";
import PrintButton from "@/components/PrintButton";
import { deleteSale } from "@/app/actions/sales";
import { prisma } from "@/lib/prisma";
import { dateTime, money2, num } from "@/lib/format";

export default async function SaleDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ new?: string }> }) {
  const id = Number((await params).id);
  const isNew = (await searchParams).new === "1";
  if (!id) notFound();
  const sale = await prisma.sale.findUnique({ where: { id }, include: { items: { include: { product: true } } } });
  if (!sale) notFound();
  const shop = process.env.NEXT_PUBLIC_SHOP_NAME || "StockPilot";

  return (
    <div className="mx-auto max-w-2xl">
      {isNew && <div className="mb-4 rounded-lg border border-green-200 bg-green-50 px-4 py-3 text-sm text-[#006c10] print:hidden">✓ Sale saved and stock updated.</div>}
      <div className="mb-4 flex flex-wrap gap-2 print:hidden">
        <Link href="/sales" className="btn-ghost">← All sales</Link>
        <Link href="/sales/new" className="btn-primary">＋ Another sale</Link>
        <PrintButton />
        <form action={deleteSale} className="ml-auto">
          <input type="hidden" name="id" value={sale.id} />
          <button className="btn-danger" title="Cancels the sale and puts the items back into stock">Cancel sale</button>
        </form>
      </div>
      <div className="card p-6 print:border-0 print:shadow-none">
        <div className="flex justify-between">
          <div><div className="text-lg font-semibold">{shop}</div><div className="text-xs text-ink-2">Tax invoice / Bill</div></div>
          <div className="text-right text-sm"><div className="font-semibold">{sale.invoiceNo}</div><div className="text-ink-2">{dateTime(sale.createdAt)}</div></div>
        </div>
        <div className="mt-4 text-sm">
          <span className="text-ink-2">Customer: </span>{sale.customerName ?? "Walk-in"}{sale.customerPhone ? ` · ${sale.customerPhone}` : ""}
          <span className="ml-4 text-ink-2">Payment: </span>{sale.paymentMode}
        </div>
        <table className="mt-4 w-full">
          <thead className="border-y border-black/10"><tr><th className="th">Item</th><th className="th text-right">Qty</th><th className="th text-right">Rate</th><th className="th text-right">Amount</th></tr></thead>
          <tbody className="divide-y divide-black/5">
            {sale.items.map((i) => (
              <tr key={i.id}>
                <td className="td">{i.product.name}<div className="text-xs text-ink-2">{i.product.sku}</div></td>
                <td className="td tabular text-right">{num(i.quantity)} {i.product.unit}</td>
                <td className="td tabular text-right">{money2(Number(i.unitPrice))}</td>
                <td className="td tabular text-right">{money2(Number(i.lineTotal))}</td>
              </tr>
            ))}
          </tbody>
          <tfoot className="border-t border-black/10">
            <tr><td className="td font-semibold" colSpan={3}>Total</td><td className="td tabular text-right text-lg font-semibold">{money2(Number(sale.total))}</td></tr>
          </tfoot>
        </table>
        <p className="mt-6 text-center text-xs text-ink-2">Thank you for your purchase!</p>
      </div>
    </div>
  );
}
