'use client';

import Link from 'next/link';
import { StockChart } from '@/components/charts/StockChart';
import { CATEGORY_LABELS } from '@/lib/constants';
import type { DynamicStock } from '@/types';

interface StockCardProps {
  stock: DynamicStock;
  rank?: number;
}

export function StockCard({ stock, rank }: StockCardProps) {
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
            <div className="font-bold text-white">
              {stock.currentPrice.toLocaleString()}원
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
