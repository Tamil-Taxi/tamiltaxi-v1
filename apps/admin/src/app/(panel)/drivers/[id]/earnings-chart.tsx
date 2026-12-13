"use client";

import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { formatInr } from "@/lib/format";

const config = { amount: { label: "Earned", color: "var(--chart-1)" } } satisfies ChartConfig;

/** Earnings per bar of the period (GET /admin/drivers/:id/earnings → bars): 2-hour slots, days or weeks. */
export function EarningsChart({ bars }: { bars: readonly { label: string; amount: number; rides: number }[] }) {
  return (
    <ChartContainer config={config} className="aspect-auto h-56 w-full">
      <BarChart data={[...bars]} margin={{ top: 8, left: -4, right: 8 }} accessibilityLayer>
        <CartesianGrid vertical={false} />
        <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={52} tickFormatter={(v: number) => formatInr(v)} />
        <ChartTooltip
          cursor={{ fill: "var(--muted)", opacity: 0.6 }}
          content={
            <ChartTooltipContent
              formatter={(value, _name, item) => (
                <span className="flex w-full justify-between gap-3">
                  <span className="text-muted-foreground">
                    {item.payload.rides} {item.payload.rides === 1 ? "trip" : "trips"}
                  </span>
                  <span className="font-medium text-foreground tabular-nums">{formatInr(Number(value))}</span>
                </span>
              )}
            />
          }
        />
        <Bar dataKey="amount" fill="var(--color-amount)" radius={[4, 4, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ChartContainer>
  );
}
