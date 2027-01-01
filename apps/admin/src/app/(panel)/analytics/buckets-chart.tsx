"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { bucketLabel, type ChartBucket } from "@/lib/analytics";
import type { Analytics, AnalyticsBucket } from "@/lib/types";

export interface BucketSeries {
  readonly key: Exclude<keyof AnalyticsBucket, "start">;
  readonly label: string;
  readonly color: string;
}

/** One bar an hour or a day, the [series] stacked from the bottom up (GET /admin/analytics → buckets). */
export function BucketsChart({ data, series, unit }: { data: readonly ChartBucket[]; series: readonly BucketSeries[]; unit: Analytics["unit"] }) {
  const config: ChartConfig = Object.fromEntries(series.map((s) => [s.key, { label: s.label, color: s.color }]));
  const rows = data.map((b) => ({ ...b, label: bucketLabel(b.start, unit) }));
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
            stackId="bucket"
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
