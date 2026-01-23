"use client";

import { Area, AreaChart, ResponsiveContainer, YAxis } from "recharts";

interface PricePoint {
  timestamp: number;
  price: number;
}

interface StockChartProps {
  data: PricePoint[];
  isPositive: boolean;
  height?: number;
}

export function StockChart({ data, isPositive, height = 80 }: StockChartProps) {
  const color = isPositive ? "var(--stock-up)" : "var(--stock-down)";
  const gradientId = `gradient-${isPositive ? "up" : "down"}`;

  const chartData = data.map((point) => ({
    value: point.price,
  }));

  const minValue = Math.min(...chartData.map((d) => d.value));
  const maxValue = Math.max(...chartData.map((d) => d.value));
  const padding = (maxValue - minValue) * 0.1;

  return (
    <ResponsiveContainer height={height} width="100%">
      <AreaChart
        data={chartData}
        margin={{ top: 0, right: 0, left: 0, bottom: 0 }}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.3} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <YAxis domain={[minValue - padding, maxValue + padding]} hide />
        <Area
          dataKey="value"
          fill={`url(#${gradientId})`}
          isAnimationActive={false}
          stroke={color}
          strokeWidth={2}
          type="monotone"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
