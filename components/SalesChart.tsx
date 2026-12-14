"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { SeriesPoint } from "@/lib/reports";
import { compact, money, num } from "@/lib/format";

const METRICS = {
  revenue: { label: "Revenue", fmt: money, axis: (v: number) => compact(v) },
  profit: { label: "Gross profit", fmt: money, axis: (v: number) => compact(v) },
  units: { label: "Units sold", fmt: num, axis: (v: number) => compact(v) },
  orders: { label: "Invoices", fmt: num, axis: (v: number) => compact(v) },
} as const;
type Metric = keyof typeof METRICS;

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
        <span>Units sold</span><span className="text-right text-ink">{num(p.units)}</span>
      </div>
    </div>
  );
}

export default function SalesChart({ data, height = 280 }: { data: SeriesPoint[]; height?: number }) {
  const [metric, setMetric] = useState<Metric>("revenue");
  const m = METRICS[metric];
  return (
    <div>
      <div className="mb-3 flex flex-wrap gap-1.5">
        {(Object.keys(METRICS) as Metric[]).map((k) => (
          <button
            key={k}
            onClick={() => setMetric(k)}
            className={`rounded-full border px-2.5 py-1 text-xs ${
              k === metric ? "border-brand bg-brand/10 text-[#1757ac]" : "border-black/10 text-ink-2 hover:text-ink"
            }`}
          >
            {METRICS[k].label}
          </button>
        ))}
      </div>
      <div style={{ height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 4, left: 0, bottom: 0 }} barCategoryGap={2}>
            <CartesianGrid vertical={false} stroke="var(--grid)" />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={{ stroke: "var(--axis)" }}
              tick={{ fontSize: 11, fill: "var(--ink-2)" }}
              interval="preserveStartEnd"
              minTickGap={16}
            />
            <YAxis
              tickLine={false}
              axisLine={false}
              width={48}
              tick={{ fontSize: 11, fill: "var(--ink-2)" }}
              tickFormatter={m.axis}
            />
            <Tooltip content={<TooltipBox />} cursor={{ fill: "rgba(37,125,224,0.08)" }} />
            <Bar dataKey={metric} name={m.label} fill="var(--series-1)" radius={[4, 4, 0, 0]} maxBarSize={36} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
