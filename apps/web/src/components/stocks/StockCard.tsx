"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StockChart } from "@/components/charts/StockChart";
import { CATEGORY_LABELS } from "@/lib/constants";
import type { DynamicStock } from "@/types";

interface StockCardProps {
  stock: DynamicStock;
  rank?: number;
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash &= hash;
  }
  return Math.abs(hash);
}

function seededRandom(seed: number): number {
  const s = (seed * 1_103_515_245 + 12_345) & 0x7f_ff_ff_ff;
  return s / 0x7f_ff_ff_ff;
}

export function StockCard({ stock, rank }: StockCardProps) {
  const [livePrice, setLivePrice] = useState(stock.currentPrice);
  const [priceDirection, setPriceDirection] = useState<"up" | "down" | null>(
    null
  );

  useEffect(() => {
    setLivePrice(stock.currentPrice);
  }, [stock.currentPrice]);

  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const seed = hashString(stock.id) + Math.floor(now / 3000);
      const random = seededRandom(seed);
      const change = (random - 0.5) * stock.currentPrice * 0.003;
      const newPrice = Math.max(10, Math.round(stock.currentPrice + change));

      setLivePrice((prev) => {
        setPriceDirection(
          newPrice > prev ? "up" : newPrice < prev ? "down" : null
        );
        return newPrice;
      });
    }, 3000);

    return () => clearInterval(interval);
  }, [stock.id, stock.currentPrice]);

  useEffect(() => {
    if (priceDirection) {
      const timeout = setTimeout(() => setPriceDirection(null), 500);
      return () => clearTimeout(timeout);
    }
  }, [priceDirection]);

  const isPositive = stock.changePercent >= 0;

  return (
    <Link href={`/stocks/${stock.id}`}>
      <div className="card cursor-pointer transition-colors hover:bg-[#222]">
        <div className="mb-3 flex items-start justify-between">
          <div className="flex items-center gap-3">
            {rank && (
              <span className="w-6 font-bold text-[var(--text-tertiary)] text-lg">
                {rank}
              </span>
            )}
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white">{stock.name}</span>
                <span className="text-[var(--text-tertiary)] text-xs">
                  {stock.ticker}
                </span>
              </div>
              <span className="text-[var(--text-tertiary)] text-xs">
                {CATEGORY_LABELS[stock.category]}
              </span>
            </div>
          </div>
          <div className="text-right">
            <div
              className={`font-bold transition-colors duration-300 ${
                priceDirection === "up"
                  ? "text-[var(--stock-up)]"
                  : priceDirection === "down"
                    ? "text-[var(--stock-down)]"
                    : "text-white"
              }`}
            >
              {livePrice.toLocaleString()}원
            </div>
            <div
              className={`font-medium text-sm ${
                isPositive ? "text-up" : "text-down"
              }`}
            >
              {isPositive ? "+" : ""}
              {stock.changePercent.toFixed(2)}%
            </div>
          </div>
        </div>
        <div className="h-16">
          <StockChart
            data={stock.priceHistory}
            height={64}
            isPositive={isPositive}
          />
        </div>
        <div className="mt-3 flex items-center justify-between text-[var(--text-tertiary)] text-xs">
          <span>거래량 {stock.volume.toLocaleString()}</span>
          <span>평점 ⭐ {stock.avgRating.toFixed(1)}</span>
        </div>
      </div>
    </Link>
  );
}
