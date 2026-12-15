import type { Product } from "@prisma/client";

/** One cart line as sent from the billing screen. quantity/unitPrice are in the unit chosen (bigger unit when alt). */
export type CartItem = { productId: number; quantity: number; unitPrice: number; serials?: string; alt?: boolean };

export const r2 = (n: number) => Math.round(n * 100) / 100;

type P = Pick<Product, "id" | "name" | "unit" | "altUnit" | "altFactor" | "gstRate" | "costPrice" | "stock">;

/**
 * Works out every line of a bill or quotation: quantity in the base unit, the bill discount spread over lines
 * in proportion to their value, and the GST included in each line (prices include GST).
 */
export function priceLines<T extends P>(products: T[], items: CartItem[], discountIn: number) {
  const byId = new Map(products.map((p) => [p.id, p]));
  const rows = items
    .filter((i) => i.quantity > 0)
    .map((i) => {
      const p = byId.get(i.productId);
      if (!p) throw new Error("A product in the cart no longer exists");
      const factor = i.alt && p.altUnit && p.altFactor && p.altFactor > 1 ? p.altFactor : 1;
      const entered = Math.floor(i.quantity);
      const price = Math.max(0, Number(i.unitPrice));
      return { p, factor, entered, qty: entered * factor, lineGross: r2(price * entered), serials: i.serials?.trim() || null };
    });
  const gross = rows.reduce((a, r) => a + r.lineGross, 0);
  const discount = r2(Math.min(Math.max(0, Number(discountIn) || 0), gross));
  let remaining = discount;
  let total = 0;
  let taxTotal = 0;
  const lines = rows.map((r, idx) => {
    const share = idx === rows.length - 1 ? remaining : r2(gross ? (discount * r.lineGross) / gross : 0);
    remaining = r2(remaining - share);
    const lineTotal = r2(r.lineGross - share);
    const rate = Number(r.p.gstRate);
    const taxAmount = r2(lineTotal - lineTotal / (1 + rate / 100));
    total += lineTotal;
    taxTotal += taxAmount;
    return {
      product: r.p,
      productId: r.p.id,
      quantity: r.qty,
      // stored per base unit so stock, profit and reports stay in one unit
      unitPrice: r2(r.lineGross / r.qty),
      lineTotal,
      gstRate: rate,
      taxAmount,
      serials: r.serials,
      unitQty: r.factor > 1 ? r.entered : null,
      unitLabel: r.factor > 1 ? r.p.altUnit : null,
    };
  });
  return { lines, gross: r2(gross), discount, total: r2(total), taxTotal: r2(taxTotal) };
}

/** Quantity as printed on a bill: "2 ton" when sold in the bigger unit, else "40 bag". */
export function billedQty(i: { quantity: number; unitQty?: unknown; unitLabel?: string | null }, baseUnit: string) {
  return i.unitLabel && i.unitQty != null ? { qty: Number(i.unitQty), unit: i.unitLabel, base: `${i.quantity} ${baseUnit}` } : { qty: i.quantity, unit: baseUnit, base: null };
}

/** Cart lines for the billing screen from saved bill / quotation items (rate before the bill discount). */
export function linesFromItems(items: { productId: number; quantity: number; unitPrice: unknown; unitQty?: unknown; unitLabel?: string | null; serials?: string | null }[]) {
  return items.map((i) => {
    const alt = !!(i.unitLabel && i.unitQty != null && Number(i.unitQty) > 0);
    const qty = alt ? Number(i.unitQty) : i.quantity;
    return { productId: i.productId, quantity: qty, unitPrice: r2((Number(i.unitPrice) * i.quantity) / qty), serials: i.serials ?? "", alt };
  });
}
