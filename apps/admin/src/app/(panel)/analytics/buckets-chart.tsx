"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatDayMonth } from "@/lib/format";
import type { AnalyticsDay } from "@/lib/types";

export interface DaySeries {
  readonly key: Exclude<keyof AnalyticsDay, "date">;
  readonly label: string;
  readonly color: string;
}

/** One bar a day, the [series] stacked from the bottom up (GET /admin/analytics → daily). */
export function DaysChart({ data, series }: { data: readonly AnalyticsDay[]; series: readonly DaySeries[] }) {
  const config: ChartConfig = Object.fromEntries(series.map((s) => [s.key, { label: s.label, color: s.color }]));
  const rows = data.map((d) => ({ ...d, label: formatDayMonth(d.date) }));
  return (
    <ChartContainer config={config} className="aspect-auto h-56 w-full">
      <BarChart data={rows} margin={{ top: 8, left: -8, right: 8 }} barCategoryGap={2} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} minTickGap={24} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={40} />
        <ChartTooltip cursor={{ fill: "var(--muted)", opacity: 0.6 }} content={<ChartTooltipContent />} />
        {series.length > 1 && <ChartLegend content={<ChartLegendContent />} />}
        {series.map((s) => (
          <Bar
            key={s.key}
            dataKey={s.key}
            stackId="day"
            fill={`var(--color-${s.key})`}
            stroke="var(--card)"
            strokeWidth={1}
            radius={[4, 4, 0, 0]}
            maxBarSize={24}
          />
        ))}
      </BarChart>
    </ChartContainer>
  );
}
