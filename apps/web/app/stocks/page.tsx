"use client";

import { Loader2, RefreshCw, Search, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { StockCard } from "@/components/stocks/StockCard";
import { useTrends } from "@/hooks/useTrends";
import { CATEGORY_LABELS } from "@/lib/constants";
import type { DynamicStock, StockCategory } from "@/types";

type SortOption = "change" | "volume" | "interest";

export default function StocksPage() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState<
    StockCategory | "all"
  >("all");
  const [sortBy, setSortBy] = useState<SortOption>("change");
  const [showFilters, setShowFilters] = useState(false);
  const [allStocks, setAllStocks] = useState<DynamicStock[]>([]);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasMore, setHasMore] = useState(true);
  const [offset, setOffset] = useState(0);
  const loadMoreRef = useRef<HTMLDivElement>(null);

  const { data: trendsData, isLoading, refetch } = useTrends(60_000);

  useEffect(() => {
    if (trendsData?.stocks) {
      setAllStocks(trendsData.stocks);
      setOffset(trendsData.stocks.length);
      setHasMore(trendsData.stocks.length >= 100);
    }
  }, [trendsData?.stocks]);

  const loadMore = useCallback(async () => {
    if (isLoadingMore || !hasMore) {
      return;
    }

    setIsLoadingMore(true);
    try {
      const response = await fetch(`/api/trends?offset=${offset}&limit=100`);
      const result = await response.json();

      if (result.success && result.data.stocks.length > 0) {
        setAllStocks((prev) => [...prev, ...result.data.stocks]);
        setOffset((prev) => prev + result.data.stocks.length);
        setHasMore(result.data.stocks.length >= 100);
      } else {
        setHasMore(false);
      }
    } catch (error) {
      console.error("Failed to load more stocks:", error);
    } finally {
      setIsLoadingMore(false);
    }
  }, [offset, isLoadingMore, hasMore]);

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry?.isIntersecting && hasMore && !isLoadingMore) {
          loadMore();
        }
      },
      { threshold: 0.1 }
    );

    if (loadMoreRef.current) {
      observer.observe(loadMoreRef.current);
    }

    return () => observer.disconnect();
  }, [loadMore, hasMore, isLoadingMore]);

  const categories: (StockCategory | "all")[] = [
    "all",
    "bluechip",
    "mid",
    "small",
    "theme",
    "etf",
  ];

  const filteredAndSortedStocks = useMemo(() => {
    let result = [...allStocks];

    if (searchQuery) {
      const query = searchQuery.toLowerCase();
      result = result.filter(
        (stock) =>
          stock.name.toLowerCase().includes(query) ||
          stock.ticker.toLowerCase().includes(query)
      );
    }

    if (selectedCategory !== "all") {
      result = result.filter((stock) => stock.category === selectedCategory);
    }

    result.sort((a, b) => {
      switch (sortBy) {
        case "change":
          return b.changePercent - a.changePercent;
        case "volume":
          return b.volume - a.volume;
        case "interest":
          return b.trendInterest - a.trendInterest;
        default:
          return 0;
      }
    });

    return result;
  }, [allStocks, searchQuery, selectedCategory, sortBy]);

  return (
    <div className="px-4 py-4">
      <div className="mb-4 flex items-center justify-between">
        <h1 className="font-bold text-lg text-white">전체 종목</h1>
        <button
          className="p-2 text-[var(--text-tertiary)] transition-colors hover:text-white"
          disabled={isLoading}
          onClick={() => refetch()}
        >
          <RefreshCw className={isLoading ? "animate-spin" : ""} size={16} />
        </button>
      </div>
      <div className="relative mb-4">
        <Search
          className="absolute top-1/2 left-3 -translate-y-1/2 text-[var(--text-tertiary)]"
          size={18}
        />
        <input
          className="w-full rounded-xl border border-[var(--card-border)] bg-[var(--card-bg)] py-3 pr-12 pl-10 text-white placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-primary)] focus:outline-none"
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="종목명 또는 티커 검색"
          type="text"
          value={searchQuery}
        />
        <button
          className={`absolute top-1/2 right-3 -translate-y-1/2 rounded p-1 ${
            showFilters
              ? "text-[var(--accent-primary)]"
              : "text-[var(--text-tertiary)]"
          }`}
          onClick={() => setShowFilters(!showFilters)}
        >
          <SlidersHorizontal size={18} />
        </button>
      </div>
      {showFilters && (
        <div className="card mb-4">
          <div className="mb-3">
            <div className="mb-2 text-[var(--text-tertiary)] text-xs">정렬</div>
            <div className="flex gap-2">
              {[
                { value: "change", label: "등락률" },
                { value: "volume", label: "거래량" },
                { value: "interest", label: "관심도" },
              ].map((option) => (
                <button
                  className={`rounded-lg px-3 py-1.5 font-medium text-xs transition-colors ${
                    sortBy === option.value
                      ? "bg-[var(--accent-primary)] text-white"
                      : "bg-[var(--card-border)] text-[var(--text-secondary)]"
                  }`}
                  key={option.value}
                  onClick={() => setSortBy(option.value as SortOption)}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="scrollbar-hide mb-4 flex gap-2 overflow-x-auto">
        {categories.map((category) => (
          <button
            className={`whitespace-nowrap rounded-full px-4 py-2 font-medium text-sm transition-colors ${
              selectedCategory === category
                ? "bg-white text-black"
                : "border border-[var(--card-border)] bg-[var(--card-bg)] text-[var(--text-secondary)]"
            }`}
            key={category}
            onClick={() => setSelectedCategory(category)}
          >
            {category === "all" ? "전체" : CATEGORY_LABELS[category]}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-4">
        {isLoading && allStocks.length === 0 ? (
          <div className="flex justify-center py-10">
            <Loader2
              className="animate-spin text-[var(--text-tertiary)]"
              size={32}
            />
          </div>
        ) : filteredAndSortedStocks.length === 0 ? (
          <div className="py-10 text-center text-[var(--text-tertiary)]">
            검색 결과가 없습니다
          </div>
        ) : (
          <>
            {filteredAndSortedStocks.map((stock, index) => (
              <StockCard key={stock.id} rank={index + 1} stock={stock} />
            ))}
            <div className="py-4" ref={loadMoreRef}>
              {isLoadingMore && (
                <div className="flex justify-center">
                  <Loader2
                    className="animate-spin text-[var(--text-tertiary)]"
                    size={24}
                  />
                </div>
              )}
              {!hasMore && allStocks.length > 0 && (
                <div className="text-center text-[var(--text-tertiary)] text-sm">
                  모든 종목을 불러왔습니다
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
