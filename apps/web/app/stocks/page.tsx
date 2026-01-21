'use client';

import { useState, useMemo } from 'react';
import { Search, SlidersHorizontal, RefreshCw } from 'lucide-react';
import { StockCard } from '@/components/stocks/StockCard';
import { CATEGORY_LABELS } from '@/lib/constants';
import { useTrends } from '@/hooks/useTrends';
import type { StockCategory } from '@/types';

type SortOption = 'change' | 'volume' | 'interest';

export default function StocksPage() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<StockCategory | 'all'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('change');
  const [showFilters, setShowFilters] = useState(false);

  const { data: trendsData, isLoading, refetch } = useTrends(60000);

  const categories: (StockCategory | 'all')[] = ['all', 'bluechip', 'mid', 'small', 'theme', 'etf'];

  const filteredAndSortedStocks = useMemo(() => {
    if (!trendsData?.stocks) return [];

    let result = [...trendsData.stocks];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (stock) =>
          stock.name.toLowerCase().includes(query) ||
          stock.ticker.toLowerCase().includes(query)
      );
    }

    if (selectedCategory !== 'all') {
      result = result.filter((stock) => stock.category === selectedCategory);
    }

    result.sort((a, b) => {
      switch (sortBy) {
        case 'change':
          return b.changePercent - a.changePercent;
        case 'volume':
          return b.volume - a.volume;
        case 'interest':
          return b.trendInterest - a.trendInterest;
        default:
          return 0;
      }
    });

    return result;
  }, [trendsData?.stocks, searchQuery, selectedCategory, sortBy]);

  return (
    <div className="px-4 py-4">
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-lg font-bold text-white">전체 종목</h1>
        <button
          onClick={() => refetch()}
          className="p-2 text-[var(--text-tertiary)] hover:text-white transition-colors"
          disabled={isLoading}
        >
          <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
        </button>
      </div>
      <div className="relative mb-4">
        <Search
          size={18}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--text-tertiary)]"
        />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="종목명 또는 티커 검색"
          className="w-full pl-10 pr-12 py-3 bg-[var(--card-bg)] border border-[var(--card-border)] rounded-xl text-white placeholder:text-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-primary)]"
        />
        <button
          onClick={() => setShowFilters(!showFilters)}
          className={`absolute right-3 top-1/2 -translate-y-1/2 p-1 rounded ${
            showFilters ? 'text-[var(--accent-primary)]' : 'text-[var(--text-tertiary)]'
          }`}
        >
          <SlidersHorizontal size={18} />
        </button>
      </div>
      {showFilters && (
        <div className="card mb-4">
          <div className="mb-3">
            <div className="text-xs text-[var(--text-tertiary)] mb-2">정렬</div>
            <div className="flex gap-2">
              {[
                { value: 'change', label: '등락률' },
                { value: 'volume', label: '거래량' },
                { value: 'interest', label: '관심도' },
              ].map((option) => (
                <button
                  key={option.value}
                  onClick={() => setSortBy(option.value as SortOption)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                    sortBy === option.value
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'bg-[var(--card-border)] text-[var(--text-secondary)]'
                  }`}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="flex gap-2 overflow-x-auto scrollbar-hide">
        {categories.map((category) => (
          <button
            key={category}
            onClick={() => setSelectedCategory(category)}
            className={`px-4 py-2 text-sm font-medium rounded-full whitespace-nowrap transition-colors ${
              selectedCategory === category
                ? 'bg-white text-black'
                : 'bg-[var(--card-bg)] text-[var(--text-secondary)] border border-[var(--card-border)]'
            }`}
          >
            {category === 'all' ? '전체' : CATEGORY_LABELS[category]}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-4">
        {isLoading && !trendsData ? (
          <div className="text-center py-10 text-[var(--text-tertiary)]">
            데이터 로딩 중...
          </div>
        ) : filteredAndSortedStocks.length === 0 ? (
          <div className="text-center py-10 text-[var(--text-tertiary)]">
            검색 결과가 없습니다
          </div>
        ) : (
          filteredAndSortedStocks.map((stock, index) => (
            <StockCard key={stock.id} stock={stock} rank={index + 1} />
          ))
        )}
      </div>
    </div>
  );
}
