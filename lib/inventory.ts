import { photoUrl } from "./photo";
import { prisma } from "./prisma";

export type StockStatus = "out" | "reorder" | "soon" | "ok";

export const STATUS_META: Record<StockStatus, { label: string; tone: string; help: string }> = {
  out: { label: "Out of stock", tone: "critical", help: "No stock left – you are losing sales." },
  reorder: { label: "Order now", tone: "serious", help: "Will run out before a new delivery can arrive." },
  soon: { label: "Order soon", tone: "warning", help: "Running low – plan a purchase this week." },
  ok: { label: "Healthy", tone: "good", help: "Enough stock for now." },
};

export const ANALYSIS_DAYS = 30;

export type ProductInsight = {
  id: number;
  name: string;
  sku: string;
  brand: string | null;
  unit: string;
  altUnit: string | null;
  altFactor: number | null;
  stock: number;
  reorderLevel: number;
  leadTimeDays: number;
  costPrice: number;
  sellPrice: number;
  categoryId: number;
  categoryName: string;
  mainCategoryName: string;
  categoryLabel: string;
  soldLast30: number;
  avgDailySales: number;
  daysLeft: number | null; // null = no recent sales, cannot predict
  stockoutDate: Date | null;
  orderByDate: Date | null;
  suggestedOrderQty: number;
  /** quantity on open (draft or ordered) purchase orders */
  onOrder: number;
  status: StockStatus;
  photo: string | null;
};

const DAY = 86_400_000;

export function analyse(p: {
  stock: number;
  reorderLevel: number;
  leadTimeDays: number;
  soldLast30: number;
}) {
  const avgDailySales = p.soldLast30 / ANALYSIS_DAYS;
  const daysLeft = avgDailySales > 0 ? p.stock / avgDailySales : null;

  let status: StockStatus = "ok";
  if (p.stock <= 0) status = "out";
  else if (p.stock <= p.reorderLevel || (daysLeft !== null && daysLeft <= p.leadTimeDays)) status = "reorder";
  else if (p.stock <= Math.ceil(p.reorderLevel * 1.5) || (daysLeft !== null && daysLeft <= p.leadTimeDays + 7))
    status = "soon";

  // Enough to cover supplier lead time + 30 days of sales, plus the safety (reorder) level.
  const target = Math.ceil(avgDailySales * (p.leadTimeDays + 30)) + p.reorderLevel;
  let suggestedOrderQty = Math.max(target - p.stock, 0);
  if (status !== "ok" && suggestedOrderQty === 0) suggestedOrderQty = Math.max(p.reorderLevel * 2 - p.stock, 1);

  const now = Date.now();
  const stockoutDate = daysLeft !== null ? new Date(now + daysLeft * DAY) : null;
  const orderByDate = daysLeft !== null ? new Date(now + Math.max(daysLeft - p.leadTimeDays, 0) * DAY) : null;

  return { avgDailySales, daysLeft, status, suggestedOrderQty, stockoutDate, orderByDate };
}

export async function getProductInsights(opts: { includeInactive?: boolean } = {}): Promise<ProductInsight[]> {
  const since = new Date(Date.now() - ANALYSIS_DAYS * DAY);
  const [products, sold, open] = await Promise.all([
    prisma.product.findMany({
      where: opts.includeInactive ? {} : { active: true },
      include: { category: { include: { parent: true } } },
      orderBy: { name: "asc" },
    }),
    prisma.$queryRaw<{ productId: number; qty: bigint }[]>`
      SELECT si."productId", SUM(si.quantity - si."returnedQty")::bigint AS qty
      FROM "SaleItem" si JOIN "Sale" s ON s.id = si."saleId"
      WHERE s."createdAt" >= ${since}
      GROUP BY si."productId"`,
    prisma.$queryRaw<{ productId: number; qty: bigint }[]>`
      SELECT i."productId", SUM(i.quantity)::bigint AS qty
      FROM "PurchaseOrderItem" i JOIN "PurchaseOrder" o ON o.id = i."orderId"
      WHERE o.status IN ('DRAFT', 'ORDERED')
      GROUP BY i."productId"`,
  ]);
  const openMap = new Map(open.map((r) => [r.productId, Number(r.qty)]));
  const soldMap = new Map(sold.map((r) => [r.productId, Number(r.qty)]));

  return products.map((p) => {
    const soldLast30 = soldMap.get(p.id) ?? 0;
    const a = analyse({ stock: p.stock, reorderLevel: p.reorderLevel, leadTimeDays: p.leadTimeDays, soldLast30 });
    const onOrder = openMap.get(p.id) ?? 0;
    return {
      id: p.id,
      name: p.name,
      sku: p.sku,
      brand: p.brand,
      unit: p.unit,
      altUnit: p.altUnit && p.altFactor && p.altFactor > 1 ? p.altUnit : null,
      altFactor: p.altUnit && p.altFactor && p.altFactor > 1 ? p.altFactor : null,
      stock: p.stock,
      reorderLevel: p.reorderLevel,
      leadTimeDays: p.leadTimeDays,
      costPrice: Number(p.costPrice),
      sellPrice: Number(p.sellPrice),
      categoryId: p.categoryId,
      categoryName: p.category.name,
      mainCategoryName: p.category.parent?.name ?? p.category.name,
      /** "Cement", or "Main › Sub" for an old sub-category */
      categoryLabel: p.category.parent ? `${p.category.parent.name} › ${p.category.name}` : p.category.name,
      soldLast30,
      photo: photoUrl(p),
      ...a,
      onOrder,
      suggestedOrderQty: Math.max(a.suggestedOrderQty - onOrder, 0),
    };
  });
}

const ORDER: Record<StockStatus, number> = { out: 0, reorder: 1, soon: 2, ok: 3 };

export async function getAlerts() {
  const all = await getProductInsights();
  return all
    .filter((p) => p.status !== "ok")
    .sort((a, b) => ORDER[a.status] - ORDER[b.status] || (a.daysLeft ?? 1e9) - (b.daysLeft ?? 1e9));
}

export async function getAlertCount() {
  return (await getAlerts()).length;
}
