"use client";

import { createClient } from "@supabase/supabase-js";
import { Loader2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import {
  Area,
  Bar,
  ComposedChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

interface PricePoint {
  timestamp: number;
  price: number;
  open?: number;
  high?: number;
  low?: number;
  close?: number;
  volume?: number;
}

interface StockDetailChartProps {
  stockId: string;
  initialData: PricePoint[];
  isPositive: boolean;
  height?: number;
  currentPrice?: number;
}

type TimeframeType = "1M" | "15M" | "1H" | "1D";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash &= hash;
  }
  return Math.abs(hash);
}

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1_103_515_245 + 12_345) & 0x7f_ff_ff_ff;
    return s / 0x7f_ff_ff_ff;
  };
}

function generateMinuteData(
  stockId: string,
  currentPrice: number,
  count: number
): PricePoint[] {
  const now = Date.now();
  const minuteMs = 60 * 1000;
  const seed = hashString(stockId) + Math.floor(now / (15 * minuteMs));
  const random = seededRandom(seed);

  const data: PricePoint[] = [];
  let price = currentPrice * (0.97 + random() * 0.03);

  for (let i = count - 1; i >= 0; i--) {
    const timestamp = now - i * minuteMs;
    const timeSeed = hashString(stockId + timestamp.toString());
    const timeRandom = seededRandom(timeSeed);

    const change = (timeRandom() - 0.5) * currentPrice * 0.005;
    price = Math.max(100, price + change);

    if (i === 0) {
      price = currentPrice;
    }

    data.push({
      timestamp,
      price: Math.round(price),
      volume: Math.floor(timeRandom() * 1000),
    });
  }

  return data;
}

function generate15MinData(
  stockId: string,
  currentPrice: number,
  count: number
): PricePoint[] {
  const now = Date.now();
  const intervalMs = 15 * 60 * 1000;
  const seed = hashString(stockId) + Math.floor(now / (60 * 60 * 1000));
  const random = seededRandom(seed);

  const data: PricePoint[] = [];
  let price = currentPrice * (0.95 + random() * 0.05);

  for (let i = count - 1; i >= 0; i--) {
    const timestamp = now - i * intervalMs;
    const timeSeed = hashString(stockId + timestamp.toString());
    const timeRandom = seededRandom(timeSeed);

    const change = (timeRandom() - 0.5) * currentPrice * 0.01;
    price = Math.max(100, price + change);

    if (i === 0) {
      price = currentPrice;
    }

    const volatility = timeRandom() * currentPrice * 0.005;

    data.push({
      timestamp,
      price: Math.round(price),
      open: Math.round(price - volatility),
      high: Math.round(price + volatility),
      low: Math.round(price - volatility * 1.5),
      close: Math.round(price),
      volume: Math.floor(timeRandom() * 5000),
    });
  }

  return data;
}

function generateHourlyData(
  stockId: string,
  currentPrice: number,
  count: number
): PricePoint[] {
  const now = Date.now();
  const intervalMs = 60 * 60 * 1000;
  const seed = hashString(stockId) + Math.floor(now / (24 * 60 * 60 * 1000));
  const random = seededRandom(seed);

  const data: PricePoint[] = [];
  let price = currentPrice * (0.92 + random() * 0.08);

  for (let i = count - 1; i >= 0; i--) {
    const timestamp = now - i * intervalMs;
    const timeSeed = hashString(stockId + timestamp.toString());
    const timeRandom = seededRandom(timeSeed);

    const change = (timeRandom() - 0.5) * currentPrice * 0.02;
    price = Math.max(100, price + change);

    if (i === 0) {
      price = currentPrice;
    }

    const volatility = timeRandom() * currentPrice * 0.01;

    data.push({
      timestamp,
      price: Math.round(price),
      open: Math.round(price - volatility),
      high: Math.round(price + volatility),
      low: Math.round(price - volatility * 1.5),
      close: Math.round(price),
      volume: Math.floor(timeRandom() * 10_000),
    });
  }

  return data;
}

export function StockDetailChart({
  stockId,
  initialData,
  isPositive,
  height = 200,
  currentPrice,
}: StockDetailChartProps) {
  const [timeframe, setTimeframe] = useState<TimeframeType>("1M");
  const [chartData, setChartData] = useState<PricePoint[]>([]);
  const [loading, setLoading] = useState(true);

  const color = isPositive ? "var(--stock-up)" : "var(--stock-down)";
  const gradientId = `stock-detail-gradient-${isPositive ? "up" : "down"}-${stockId.slice(0, 8)}`;

  const basePrice = currentPrice || initialData.at(-1)?.price || 50_000;

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      const supabase = createClient(supabaseUrl, supabaseAnonKey);

      try {
        if (timeframe === "1M") {
          const { data } = await supabase
            .from("price_history")
            .select("price, recorded_at, volume")
            .eq("stock_id", stockId)
            .eq("time_interval", "1M")
            .order("timestamp", { ascending: true })
            .limit(60);

          if (data && data.length > 5) {
            setChartData(
              data.map((d) => ({
                timestamp: new Date(d.recorded_at).getTime(),
                price: d.price,
                volume: d.volume,
              }))
            );
          } else {
            setChartData(generateMinuteData(stockId, basePrice, 30));
          }
        } else if (timeframe === "15M") {
          const { data } = await supabase
            .from("price_candles_15m")
            .select("candle_time, open, high, low, close, volume")
            .eq("stock_id", stockId)
            .order("candle_time", { ascending: true })
            .limit(48);

          if (data && data.length > 3) {
            setChartData(
              data.map((d) => ({
                timestamp: new Date(d.candle_time).getTime(),
                price: d.close,
                open: d.open,
                high: d.high,
                low: d.low,
                close: d.close,
                volume: d.volume,
              }))
            );
          } else {
            setChartData(generate15MinData(stockId, basePrice, 24));
          }
        } else if (timeframe === "1H") {
          const { data } = await supabase
            .from("price_candles_1h")
            .select("candle_time, open, high, low, close, volume")
            .eq("stock_id", stockId)
            .order("candle_time", { ascending: true })
            .limit(24);

          if (data && data.length > 3) {
            setChartData(
              data.map((d) => ({
                timestamp: new Date(d.candle_time).getTime(),
                price: d.close,
                open: d.open,
                high: d.high,
                low: d.low,
                close: d.close,
                volume: d.volume,
              }))
            );
          } else {
            setChartData(generateHourlyData(stockId, basePrice, 24));
          }
        } else if (timeframe === "1D") {
          if (initialData && initialData.length > 0) {
            setChartData(initialData);
          } else {
            const { data } = await supabase
              .from("price_history")
              .select("price, recorded_at, volume")
              .eq("stock_id", stockId)
              .eq("time_interval", "1D")
              .order("timestamp", { ascending: true })
              .limit(30);

            if (data && data.length > 0) {
              setChartData(
                data.map((d) => ({
                  timestamp: new Date(d.recorded_at).getTime(),
                  price: d.price,
                  volume: d.volume,
                }))
              );
            }
          }
        }
      } catch (e) {
        console.error("Failed to fetch chart data:", e);
        if (timeframe === "1M") {
          setChartData(generateMinuteData(stockId, basePrice, 30));
        } else if (timeframe === "15M") {
          setChartData(generate15MinData(stockId, basePrice, 24));
        } else if (timeframe === "1H") {
          setChartData(generateHourlyData(stockId, basePrice, 24));
        } else {
          setChartData(initialData);
        }
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, [stockId, timeframe, initialData, basePrice]);

  const formattedData = useMemo(() => {
    return chartData.map((point) => {
      const date = new Date(point.timestamp);
      let label = "";

      switch (timeframe) {
        case "1M":
          label = `${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}`;
          break;
        case "15M":
          label = `${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}`;
          break;
        case "1H":
          label = `${date.getMonth() + 1}/${date.getDate()} ${date.getHours()}시`;
          break;
        case "1D":
          label = `${date.getMonth() + 1}/${date.getDate()}`;
          break;
      }

      return {
        label,
        value: point.price,
        open: point.open,
        high: point.high,
        low: point.low,
        close: point.close,
        volume: point.volume,
      };
    });
  }, [chartData, timeframe]);

  const values = formattedData.map((d) => d.value).filter((v) => v > 0);
  const minValue = values.length > 0 ? Math.min(...values) : 0;
  const maxValue = values.length > 0 ? Math.max(...values) : 100;
  const padding = (maxValue - minValue) * 0.1 || 100;

  const timeframes: { key: TimeframeType; label: string }[] = [
    { key: "1M", label: "1분" },
    { key: "15M", label: "15분" },
    { key: "1H", label: "1시간" },
    { key: "1D", label: "1일" },
  ];

  return (
    <div>
      <div className="mb-3 flex gap-1.5">
        {timeframes.map((tf) => (
          <button
            className={`rounded-full px-2.5 py-1 font-medium text-xs transition-colors ${
              timeframe === tf.key
                ? "bg-[var(--accent-primary)] text-white"
                : "bg-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--divider)]"
            }`}
            key={tf.key}
            onClick={() => setTimeframe(tf.key)}
          >
            {tf.label}
          </button>
        ))}
      </div>
      {loading ? (
        <div className="flex items-center justify-center" style={{ height }}>
          <Loader2
            className="animate-spin text-[var(--text-tertiary)]"
            size={24}
          />
        </div>
      ) : formattedData.length === 0 ? (
        <div className="flex items-center justify-center" style={{ height }}>
          <div className="text-[var(--text-tertiary)] text-sm">데이터 없음</div>
        </div>
      ) : (
        <ResponsiveContainer height={height} width="100%">
          <ComposedChart
            data={formattedData}
            margin={{ top: 10, right: 0, left: 0, bottom: 0 }}
          >
            <defs>
              <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.3} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <XAxis
              axisLine={false}
              dataKey="label"
              interval="preserveStartEnd"
              tick={{ fill: "var(--text-tertiary)", fontSize: 10 }}
              tickLine={false}
              tickMargin={8}
            />
            <YAxis
              axisLine={false}
              domain={[minValue - padding, maxValue + padding]}
              tick={{ fill: "var(--text-tertiary)", fontSize: 10 }}
              tickFormatter={(value) => value.toLocaleString()}
              tickLine={false}
              width={50}
              yAxisId="price"
            />
            <YAxis
              axisLine={false}
              domain={[0, "dataMax"]}
              orientation="right"
              tick={false}
              tickLine={false}
              width={0}
              yAxisId="volume"
            />
            <Tooltip
              contentStyle={{
                background: "var(--card-bg)",
                border: "1px solid var(--card-border)",
                borderRadius: "8px",
                fontSize: "12px",
              }}
              formatter={(value: number, name: string) => {
                if (name === "volume") {
                  return [`${value?.toLocaleString() ?? 0}`, "거래량"];
                }
                if (name === "value") {
                  return [`${value?.toLocaleString()}원`, "가격"];
                }
                if (name === "high") {
                  return [`${value?.toLocaleString()}원`, "고가"];
                }
                if (name === "low") {
                  return [`${value?.toLocaleString()}원`, "저가"];
                }
                return [value?.toLocaleString(), name];
              }}
              labelStyle={{ color: "var(--text-secondary)" }}
            />
            <Bar
              dataKey="volume"
              fill="var(--card-border)"
              opacity={0.3}
              yAxisId="volume"
            />
            <Area
              dataKey="value"
              fill={`url(#${gradientId})`}
              stroke={color}
              strokeWidth={2}
              type="monotone"
              yAxisId="price"
            />
          </ComposedChart>
        </ResponsiveContainer>
      )}
    </div>
  );
}
