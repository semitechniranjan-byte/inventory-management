import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth";
import { salesSeries, type Period } from "@/lib/reports";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  if (!(await verifySessionToken((await cookies()).get(SESSION_COOKIE)?.value))) return new Response("Unauthorized", { status: 401 });
  const p = new URL(req.url).searchParams.get("period");
  const period: Period = p === "day" || p === "week" || p === "year" ? p : "month";
  const rows = await salesSeries(period);
  const csv = ["Period,Invoices,Units,Revenue,Gross profit", ...rows.map((r) => `${r.key},${r.orders},${r.units},${r.revenue.toFixed(2)},${r.profit.toFixed(2)}`)].join("\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv", "Content-Disposition": `attachment; filename="sales-${period}.csv"` },
  });
}
