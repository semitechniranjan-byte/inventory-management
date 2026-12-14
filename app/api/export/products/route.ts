import { getProductInsights, STATUS_META } from "@/lib/inventory";
import { csvResponse } from "@/lib/csv";

export const dynamic = "force-dynamic";

export async function GET() {
  const list = await getProductInsights({ includeInactive: true });
  return csvResponse(
    `stock-${new Date().toISOString().slice(0, 10)}.csv`,
    ["SKU", "Product", "Brand", "Main category", "Category", "Unit", "Cost price", "Selling price", "In stock", "Stock value (cost)", "Min level", "Sold last 30 days", "Days left", "On order", "Suggested order qty", "Status"],
    list.map((p) => [
      p.sku, p.name, p.brand, p.mainCategoryName, p.categoryName, p.unit, p.costPrice, p.sellPrice, p.stock,
      (p.stock * p.costPrice).toFixed(2), p.reorderLevel, p.soldLast30, p.daysLeft === null ? "" : Math.round(p.daysLeft),
      p.onOrder, p.suggestedOrderQty, STATUS_META[p.status].label,
    ]),
  );
}
