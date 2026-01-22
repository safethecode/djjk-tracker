'use client';

import { Area, AreaChart, ResponsiveContainer, XAxis, YAxis, Tooltip } from 'recharts';
import { useMemo } from 'react';
import { Loader2 } from 'lucide-react';
import type { TrendHistoryPoint } from '@/types';

interface IndexChartProps {
  isPositive: boolean;
  height?: number;
  data?: TrendHistoryPoint[];
  currentValue?: number;
}

export function IndexChart({ isPositive, height = 200, data, currentValue }: IndexChartProps) {
  const color = isPositive ? 'var(--stock-up)' : 'var(--stock-down)';
  const gradientId = `index-gradient-${isPositive ? 'up' : 'down'}-${Math.random().toString(36).slice(2, 7)}`;

  const { chartData, hasEstimated } = useMemo(() => {
    if (!data || data.length === 0) {
      return { chartData: [], hasEstimated: false, firstEstimatedDate: null };
    }

    let hasEst = false;
    let firstEstDate: string | null = null;

    let firstEstIdx = -1;
    for (let i = 0; i < data.length; i++) {
      if (data[i]?.estimated) {
        firstEstIdx = i;
        break;
      }
    }

    const formatted = data.map((d, idx) => {
      const isIntraday = d.date.includes(':') || d.date.match(/^\d{2}\/\d{2}/);
      const formattedDate = isIntraday ? d.date : d.date.slice(5).replace('-', '/');

      if (d.estimated && !firstEstDate) {
        firstEstDate = formattedDate;
        hasEst = true;
      }

      const isConnectionPoint = firstEstIdx > 0 && idx === firstEstIdx - 1;

      return {
        date: formattedDate,
        value: d.value,
        estimated: d.estimated || false,
        actualValue: d.estimated ? null : d.value,
        estimatedValue: d.estimated ? d.value : (isConnectionPoint ? d.value : null),
      };
    });

    if (currentValue && formatted.length > 0) {
      const lastItem = formatted[formatted.length - 1];
      if (lastItem) {
        if (lastItem.estimated) {
          lastItem.estimatedValue = currentValue;
        } else {
          lastItem.actualValue = currentValue;
        }
        lastItem.value = currentValue;
      }
    }

    return { chartData: formatted, hasEstimated: hasEst, firstEstimatedDate: firstEstDate };
  }, [data, currentValue]);

  if (chartData.length === 0) {
    return (
      <div className="h-full flex items-center justify-center">
        <Loader2 className="animate-spin text-[var(--text-tertiary)]" size={24} />
      </div>
    );
  }

  return (
    <div className="relative">
      {hasEstimated && (
        <div className="absolute top-0 right-0 flex items-center gap-1.5 text-[10px] text-[var(--text-tertiary)] z-10">
          <span className="w-4 border-t border-dashed border-[var(--text-tertiary)]" />
          <span>추정</span>
        </div>
      )}
      <ResponsiveContainer width="100%" height={height}>
        <AreaChart data={chartData} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.4} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
            <linearGradient id={`${gradientId}-est`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--text-tertiary)" stopOpacity={0.15} />
              <stop offset="100%" stopColor="var(--text-tertiary)" stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis
            dataKey="date"
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--text-tertiary)', fontSize: 10 }}
            interval="preserveStartEnd"
            tickMargin={8}
          />
          <YAxis
            axisLine={false}
            tickLine={false}
            tick={{ fill: 'var(--text-tertiary)', fontSize: 10 }}
            domain={['auto', 'auto']}
            tickFormatter={(value) => value.toLocaleString()}
            width={50}
          />
          <Tooltip
            contentStyle={{
              background: 'var(--card-bg)',
              border: '1px solid var(--card-border)',
              borderRadius: '8px',
              fontSize: '12px',
            }}
            labelStyle={{ color: 'var(--text-secondary)' }}
            formatter={(value: number, name: string, props: { payload?: { estimated?: boolean } }) => {
              const isEst = props.payload?.estimated;
              return [
                `${value.toLocaleString()}${isEst ? ' (추정)' : ''}`,
                'DJJK'
              ];
            }}
          />
          <Area
            type="monotone"
            dataKey="actualValue"
            stroke={color}
            strokeWidth={2}
            fill={`url(#${gradientId})`}
            connectNulls
          />
          <Area
            type="monotone"
            dataKey="estimatedValue"
            stroke="var(--text-tertiary)"
            strokeWidth={2}
            strokeDasharray="4 4"
            fill={`url(#${gradientId}-est)`}
            connectNulls
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
