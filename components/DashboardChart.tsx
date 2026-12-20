"use client";

import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { SeriesPoint } from "@/lib/reports";
import { compact, money, num } from "@/lib/format";

function TooltipBox({ active, payload }: { active?: boolean; payload?: { payload: SeriesPoint }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-black/10 bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-semibold text-ink">{p.label}</div>
      <div className="tabular grid grid-cols-[auto_auto] gap-x-4 gap-y-0.5 text-ink-2">
        <span>Revenue</span><span className="text-right text-ink">{money(p.revenue)}</span>
        <span>Gross profit</span><span className="text-right text-ink">{money(p.profit)}</span>
        <span>Invoices</span><span className="text-right text-ink">{num(p.orders)}</span>
      </div>
    </div>
  );
}

/** Compact revenue (bars) + gross profit (line) chart for the dashboard. */
export default function DashboardChart({ data, height = 210 }: { data: SeriesPoint[]; height?: number }) {
  return (
    <div style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 6, right: 4, left: 0, bottom: 0 }} barCategoryGap="25%">
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis dataKey="label" tickLine={false} axisLine={{ stroke: "var(--axis)" }} tick={{ fontSize: 11, fill: "var(--ink-2)" }} interval="preserveStartEnd" minTickGap={14} />
          <YAxis tickLine={false} axisLine={false} width={44} tick={{ fontSize: 11, fill: "var(--ink-2)" }} tickFormatter={(v: number) => compact(v)} />
          <Tooltip content={<TooltipBox />} cursor={{ fill: "rgba(37,125,224,0.07)" }} />
          <Bar dataKey="revenue" name="Revenue" fill="#3b82f6" radius={[3, 3, 0, 0]} maxBarSize={26} />
          <Line dataKey="profit" name="Gross profit" type="monotone" stroke="#14b8a6" strokeWidth={2} dot={false} activeDot={{ r: 4 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
