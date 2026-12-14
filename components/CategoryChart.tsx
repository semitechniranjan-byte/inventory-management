"use client";

import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis, YAxis, LabelList } from "recharts";
import { compact, money, num } from "@/lib/format";

type Row = { name: string; revenue: number; units: number };

function TooltipBox({ active, payload }: { active?: boolean; payload?: { payload: Row }[] }) {
  if (!active || !payload?.length) return null;
  const p = payload[0].payload;
  return (
    <div className="rounded-lg border border-black/10 bg-white px-3 py-2 text-xs shadow-md">
      <div className="mb-1 font-semibold">{p.name}</div>
      <div className="tabular text-ink-2">Revenue <span className="text-ink">{money(p.revenue)}</span></div>
      <div className="tabular text-ink-2">Units <span className="text-ink">{num(p.units)}</span></div>
    </div>
  );
}

export default function CategoryChart({ data }: { data: Row[] }) {
  if (!data.length) return <p className="py-8 text-center text-sm text-ink-2">No sales in this period yet.</p>;
  return (
    <div style={{ height: Math.max(120, data.length * 38) }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} layout="vertical" margin={{ left: 0, right: 56, top: 0, bottom: 0 }} barCategoryGap={6}>
          <XAxis type="number" hide />
          <YAxis
            type="category"
            dataKey="name"
            width={96}
            tickLine={false}
            axisLine={{ stroke: "var(--axis)" }}
            tick={{ fontSize: 12, fill: "var(--ink)" }}
          />
          <Tooltip content={<TooltipBox />} cursor={{ fill: "rgba(37,125,224,0.08)" }} />
          <Bar dataKey="revenue" fill="var(--series-1)" radius={[0, 4, 4, 0]} maxBarSize={22}>
            <LabelList dataKey="revenue" position="right" formatter={(v) => compact(Number(v))} style={{ fontSize: 11, fill: "var(--ink-2)" }} />
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
