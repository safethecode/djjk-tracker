'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { StockChart } from '@/components/charts/StockChart';
import { CATEGORY_LABELS } from '@/lib/constants';
import type { DynamicStock } from '@/types';

interface StockCardProps {
  stock: DynamicStock;
  rank?: number;
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function seededRandom(seed: number): number {
  const s = (seed * 1103515245 + 12345) & 0x7fffffff;
  return s / 0x7fffffff;
}

export function StockCard({ stock, rank }: StockCardProps) {
  const [livePrice, setLivePrice] = useState(stock.currentPrice);
  const [priceDirection, setPriceDirection] = useState<'up' | 'down' | null>(null);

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

      setLivePrice(prev => {
        setPriceDirection(newPrice > prev ? 'up' : newPrice < prev ? 'down' : null);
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
      <div className="card hover:bg-[#222] transition-colors cursor-pointer">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-3">
            {rank && (
              <span className="text-lg font-bold text-[var(--text-tertiary)] w-6">
                {rank}
              </span>
            )}
            <div>
              <div className="flex items-center gap-2">
                <span className="font-semibold text-white">{stock.name}</span>
                <span className="text-xs text-[var(--text-tertiary)]">{stock.ticker}</span>
              </div>
              <span className="text-xs text-[var(--text-tertiary)]">
                {CATEGORY_LABELS[stock.category]}
              </span>
            </div>
          </div>
          <div className="text-right">
            <div className={`font-bold transition-colors duration-300 ${
              priceDirection === 'up' ? 'text-[var(--stock-up)]' :
              priceDirection === 'down' ? 'text-[var(--stock-down)]' : 'text-white'
            }`}>
              {livePrice.toLocaleString()}원
            </div>
            <div
              className={`text-sm font-medium ${
                isPositive ? 'text-up' : 'text-down'
              }`}
            >
              {isPositive ? '+' : ''}{stock.changePercent.toFixed(2)}%
            </div>
          </div>
        </div>
        <div className="h-16">
          <StockChart
            data={stock.priceHistory}
            isPositive={isPositive}
            height={64}
          />
        </div>
        <div className="flex justify-between items-center mt-3 text-xs text-[var(--text-tertiary)]">
          <span>거래량 {stock.volume.toLocaleString()}</span>
          <span>평점 ⭐ {stock.avgRating.toFixed(1)}</span>
        </div>
      </div>
    </Link>
  );
}
