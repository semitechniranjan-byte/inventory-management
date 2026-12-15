import { prisma } from "./prisma";

export type SupplierBalance = { purchased: number; paid: number; opening: number; due: number; bought12m: number };

/** What each supplier has supplied (stock in at cost + old balance) and what has been paid. */
export async function supplierBalances(): Promise<Map<number, SupplierBalance>> {
  const [sups, bought, paid] = await Promise.all([
    prisma.supplier.findMany({ select: { id: true, openingBalance: true } }),
    prisma.$queryRaw<{ supplierId: number; amount: number; recent: number }[]>`
      SELECT "supplierId", SUM(quantity * "unitCost")::float AS amount,
             SUM(CASE WHEN "createdAt" >= now() - interval '365 days' THEN quantity * "unitCost" ELSE 0 END)::float AS recent
      FROM "StockEntry" WHERE "supplierId" IS NOT NULL GROUP BY "supplierId"`,
    prisma.$queryRaw<{ supplierId: number; amount: number }[]>`
      SELECT "supplierId", SUM(amount)::float AS amount FROM "SupplierPayment" GROUP BY "supplierId"`,
  ]);
  const b = new Map(bought.map((r) => [r.supplierId, r]));
  const p = new Map(paid.map((r) => [r.supplierId, r.amount]));
  return new Map(
    sups.map((s) => {
      const opening = Number(s.openingBalance);
      const purchased = b.get(s.id)?.amount ?? 0;
      const pd = p.get(s.id) ?? 0;
      return [s.id, { opening, purchased, paid: pd, due: Math.round((opening + purchased - pd) * 100) / 100, bought12m: b.get(s.id)?.recent ?? 0 }];
    }),
  );
}
