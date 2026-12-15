"use server";

import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { refreshData } from "@/lib/cache";
import { parseCsv } from "@/lib/csv-parse";

export type PriceState = { ok?: string; error?: string } | null;
const r2 = (n: number) => Math.round(n * 100) / 100;

/** Save the cost and selling price of many products at once. */
export async function savePrices(_: PriceState, form: FormData): Promise<PriceState> {
  await requireAdmin();
  const products = await prisma.product.findMany({ where: { active: true }, select: { id: true, costPrice: true, sellPrice: true } });
  const ops = [];
  for (const p of products) {
    const c = form.get(`cost_${p.id}`), s = form.get(`sell_${p.id}`);
    if (c === null || s === null) continue;
    const cost = Number(c), sell = Number(s);
    if (!(cost >= 0) || !(sell >= 0)) return { error: "Prices must be numbers, 0 or more" };
    if (r2(cost) !== Number(p.costPrice) || r2(sell) !== Number(p.sellPrice)) {
      ops.push(prisma.product.update({ where: { id: p.id }, data: { costPrice: r2(cost), sellPrice: r2(sell) } }));
    }
  }
  if (!ops.length) return { ok: "No prices changed" };
  await prisma.$transaction(ops);
  refreshData();
  return { ok: `Updated prices of ${ops.length} product${ops.length > 1 ? "s" : ""}` };
}

/** Raise or lower prices of a whole category by a percentage. */
export async function changeByPercent(_: PriceState, form: FormData): Promise<PriceState> {
  await requireAdmin();
  const catId = Number(form.get("categoryId") || 0);
  const pct = Number(form.get("percent"));
  const which = String(form.get("which") || "sell");
  if (!pct || pct < -90 || pct > 500) return { error: "Enter a percentage between -90 and 500" };
  const products = await prisma.product.findMany({
    where: { active: true, ...(catId ? { OR: [{ categoryId: catId }, { category: { parentId: catId } }] } : {}) },
    select: { id: true, costPrice: true, sellPrice: true },
  });
  const f = 1 + pct / 100;
  await prisma.$transaction(products.map((p) => prisma.product.update({
    where: { id: p.id },
    data: {
      ...(which !== "cost" ? { sellPrice: Math.round(Number(p.sellPrice) * f) } : {}),
      ...(which !== "sell" ? { costPrice: r2(Number(p.costPrice) * f) } : {}),
    },
  })));
  refreshData();
  return { ok: `${pct > 0 ? "Raised" : "Lowered"} ${which === "both" ? "cost and selling" : which === "cost" ? "cost" : "selling"} price of ${products.length} products by ${Math.abs(pct)}%` };
}

/** Update prices from a CSV / Excel-saved-as-CSV file with SKU, Cost price and Selling price columns. */
export async function importPrices(_: PriceState, form: FormData): Promise<PriceState> {
  await requireAdmin();
  const file = form.get("file");
  if (!(file instanceof File) || !file.size) return { error: "Choose a CSV file" };
  if (file.size > 2_000_000) return { error: "File is too large (max 2 MB)" };
  const rows = parseCsv(await file.text());
  if (rows.length < 2) return { error: "The file has no rows" };
  const head = rows[0].map((h) => h.trim().toLowerCase());
  const col = (...names: string[]) => head.findIndex((h) => names.includes(h));
  const iSku = col("sku", "code", "sku / code");
  const iCost = col("cost price", "cost", "purchase price");
  const iSell = col("selling price", "sell price", "price", "mrp", "rate");
  if (iSku < 0 || (iCost < 0 && iSell < 0)) return { error: 'The first row must have "SKU" and "Cost price" and/or "Selling price" columns' };
  const bySku = new Map((await prisma.product.findMany({ select: { id: true, sku: true } })).map((p) => [p.sku.toLowerCase(), p.id]));
  const ops = [];
  const missing: string[] = [];
  const num = (v: string | undefined) => {
    const n = Number(String(v ?? "").replace(/[₹,\s]/g, ""));
    return v !== undefined && String(v).trim() !== "" && n >= 0 ? r2(n) : undefined;
  };
  for (const r of rows.slice(1)) {
    const sku = (r[iSku] ?? "").trim();
    if (!sku) continue;
    const id = bySku.get(sku.toLowerCase());
    if (!id) { missing.push(sku); continue; }
    const cost = iCost >= 0 ? num(r[iCost]) : undefined;
    const sell = iSell >= 0 ? num(r[iSell]) : undefined;
    if (cost === undefined && sell === undefined) continue;
    ops.push(prisma.product.update({ where: { id }, data: { ...(cost !== undefined ? { costPrice: cost } : {}), ...(sell !== undefined ? { sellPrice: sell } : {}) } }));
  }
  if (ops.length) await prisma.$transaction(ops);
  refreshData();
  return {
    ok: `Updated ${ops.length} product${ops.length === 1 ? "" : "s"}${missing.length ? `. Not found: ${missing.slice(0, 8).join(", ")}${missing.length > 8 ? ` and ${missing.length - 8} more` : ""}` : ""}`,
  };
}
