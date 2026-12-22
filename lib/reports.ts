import { Prisma } from "@prisma/client";
import { prisma } from "./prisma";

export type Period = "day" | "week" | "month" | "year";

export function tz() {
  const t = process.env.APP_TIMEZONE || "Asia/Kolkata";
  return /^[A-Za-z_]+(\/[A-Za-z_+-]+)*$/.test(t) ? t : "UTC";
}

/** createdAt is stored in UTC; convert to the shop's local time. */
const LOCAL = (col: string) => Prisma.raw(`((${col} AT TIME ZONE 'UTC') AT TIME ZONE '${tz()}')`);
const NOW_LOCAL = () => Prisma.raw(`(now() AT TIME ZONE '${tz()}')`);

export type SeriesPoint = { key: string; label: string; revenue: number; profit: number; orders: number; units: number };

const RANGE: Record<Period, { count: number; interval: string }> = {
  day: { count: 30, interval: "29 days" },
  week: { count: 12, interval: "11 weeks" },
  month: { count: 12, interval: "11 months" },
  year: { count: 5, interval: "4 years" },
};

/** Sales totals for the last 30 days / 12 months / 5 years, with empty buckets filled. */
export async function salesSeries(period: Period): Promise<SeriesPoint[]> {
  const { count, interval } = RANGE[period];
  const unit = Prisma.raw(`'${period}'`);
  const rows = await prisma.$queryRaw<
    { bucket: Date; revenue: Prisma.Decimal; profit: Prisma.Decimal; orders: bigint; units: bigint }[]
  >`
    WITH s AS (
      SELECT s.id, s.total - s.returned AS total, date_trunc(${unit}, ${LOCAL('s."createdAt"')}) AS bucket
      FROM "Sale" s
      WHERE ${LOCAL('s."createdAt"')} >= date_trunc(${unit}, ${NOW_LOCAL()}) - interval '${Prisma.raw(interval)}'
    ),
    i AS (
      SELECT si."saleId", SUM(si.quantity - si."returnedQty") AS units, SUM((si."lineTotal" - si."returnedAmount") - si."unitCost" * (si.quantity - si."returnedQty")) AS profit
      FROM "SaleItem" si GROUP BY si."saleId"
    )
    SELECT s.bucket, SUM(s.total) AS revenue, COALESCE(SUM(i.profit),0) AS profit,
           COUNT(*)::bigint AS orders, COALESCE(SUM(i.units),0)::bigint AS units
    FROM s LEFT JOIN i ON i."saleId" = s.id
    GROUP BY 1 ORDER BY 1`;

  const keyOf = (d: Date) => {
    const iso = d.toISOString();
    return period === "day" || period === "week" ? iso.slice(0, 10) : period === "month" ? iso.slice(0, 7) : iso.slice(0, 4);
  };
  const map = new Map(rows.map((r) => [keyOf(new Date(r.bucket)), r]));

  // Build the bucket list in the shop's local calendar.
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: tz(), year: "numeric", month: "2-digit", day: "2-digit" })
    .format(new Date())
    .split("-")
    .map(Number);
  const [y, m, d] = parts;
  const out: SeriesPoint[] = [];
  for (let k = count - 1; k >= 0; k--) {
    let dt: Date;
    if (period === "day") dt = new Date(Date.UTC(y, m - 1, d - k));
    // weeks start on Monday (same as Postgres date_trunc('week'))
    else if (period === "week") dt = new Date(Date.UTC(y, m - 1, d - ((new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7) - 7 * k));
    else if (period === "month") dt = new Date(Date.UTC(y, m - 1 - k, 1));
    else dt = new Date(Date.UTC(y - k, 0, 1));
    const key = keyOf(dt);
    const r = map.get(key);
    const label =
      period === "day" || period === "week"
        ? dt.toLocaleDateString("en-GB", { day: "2-digit", month: "short", timeZone: "UTC" })
        : period === "month"
          ? dt.toLocaleDateString("en-GB", { month: "short", year: "2-digit", timeZone: "UTC" })
          : String(dt.getUTCFullYear());
    out.push({
      key,
      label,
      revenue: r ? Number(r.revenue) : 0,
      profit: r ? Number(r.profit) : 0,
      orders: r ? Number(r.orders) : 0,
      units: r ? Number(r.units) : 0,
    });
  }
  return out;
}

export type Kpi = { revenue: number; profit: number; orders: number; units: number };

/** Totals for today, this week, this month and this year (shop local time). */
export async function salesKpis(): Promise<Record<Period, Kpi>> {
  const result = {} as Record<Period, Kpi>;
  await Promise.all((["day", "week", "month", "year"] as Period[]).map(async (p) => {
    const unit = Prisma.raw(`'${p}'`);
    const [r] = await prisma.$queryRaw<
      { revenue: Prisma.Decimal | null; profit: Prisma.Decimal | null; orders: bigint; units: bigint | null }[]
    >`
      SELECT SUM(si."lineTotal" - si."returnedAmount") AS revenue,
             SUM((si."lineTotal" - si."returnedAmount") - si."unitCost" * (si.quantity - si."returnedQty")) AS profit,
             COUNT(DISTINCT s.id)::bigint AS orders,
             SUM(si.quantity - si."returnedQty")::bigint AS units
      FROM "Sale" s JOIN "SaleItem" si ON si."saleId" = s.id
      WHERE ${LOCAL('s."createdAt"')} >= date_trunc(${unit}, ${NOW_LOCAL()})`;
    result[p] = {
      revenue: Number(r?.revenue ?? 0),
      profit: Number(r?.profit ?? 0),
      orders: Number(r?.orders ?? 0),
      units: Number(r?.units ?? 0),
    };
  }));
  return result;
}

/** Revenue and units by main category for the current period. */
export async function salesByCategory(period: Period) {
  const unit = Prisma.raw(`'${period}'`);
  const rows = await prisma.$queryRaw<{ name: string; revenue: Prisma.Decimal; units: bigint }[]>`
    SELECT COALESCE(pc.name, c.name) AS name, SUM(si."lineTotal" - si."returnedAmount") AS revenue, SUM(si.quantity - si."returnedQty")::bigint AS units
    FROM "SaleItem" si
    JOIN "Sale" s ON s.id = si."saleId"
    JOIN "Product" p ON p.id = si."productId"
    JOIN "Category" c ON c.id = p."categoryId"
    LEFT JOIN "Category" pc ON pc.id = c."parentId"
    WHERE ${LOCAL('s."createdAt"')} >= date_trunc(${unit}, ${NOW_LOCAL()})
    GROUP BY 1 ORDER BY 2 DESC`;
  return rows.map((r) => ({ name: r.name, revenue: Number(r.revenue), units: Number(r.units) }));
}

/** Best-selling products for the current period. */
export async function topProducts(period: Period, limit = 8) {
  const unit = Prisma.raw(`'${period}'`);
  const rows = await prisma.$queryRaw<{ id: number; name: string; units: bigint; revenue: Prisma.Decimal }[]>`
    SELECT p.id, p.name, SUM(si.quantity - si."returnedQty")::bigint AS units, SUM(si."lineTotal" - si."returnedAmount") AS revenue
    FROM "SaleItem" si
    JOIN "Sale" s ON s.id = si."saleId"
    JOIN "Product" p ON p.id = si."productId"
    WHERE ${LOCAL('s."createdAt"')} >= date_trunc(${unit}, ${NOW_LOCAL()})
    GROUP BY p.id, p.name ORDER BY 4 DESC LIMIT ${limit}`;
  return rows.map((r) => ({ id: r.id, name: r.name, units: Number(r.units), revenue: Number(r.revenue) }));
}

export const PERIOD_LABEL: Record<Period, { now: string; series: string }> = {
  day: { now: "Today", series: "Last 30 days" },
  week: { now: "This week", series: "Last 12 weeks (week starting Monday)" },
  month: { now: "This month", series: "Last 12 months" },
  year: { now: "This year", series: "Last 5 years" },
};
