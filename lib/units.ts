/** Helpers for products sold in a bigger unit too (e.g. cement: bag, and ton = 20 bags). */
export type Unitish = { unit: string; altUnit?: string | null; altFactor?: number | null };

export const hasAlt = (p: Unitish) => !!(p.altUnit && p.altFactor && p.altFactor > 1);

/** "45 bag" or "45 bag (2 ton 5 bag)" */
export function qtyLabel(qty: number, p: Unitish) {
  if (!hasAlt(p) || qty < p.altFactor!) return `${qty} ${p.unit}`;
  const big = Math.floor(qty / p.altFactor!);
  const rest = qty % p.altFactor!;
  return `${qty} ${p.unit} (${big} ${p.altUnit}${rest ? ` ${rest} ${p.unit}` : ""})`;
}
