"use client";

import { useCallback, useEffect, useState } from "react";
import type {
  StoreCategory,
  StoreSearchOptions,
  StoreSummary,
} from "@/types/store";

interface UseStoresOptions {
  category?: StoreCategory;
  query?: string;
  sortBy?: StoreSearchOptions["sortBy"];
  limit?: number;
  autoFetch?: boolean;
}

interface StoresState {
  stores: StoreSummary[];
  total: number;
  page: number;
  totalPages: number;
  loading: boolean;
  error: string | null;
}

export function useStores(options: UseStoresOptions = {}) {
  const {
    category,
    query,
    sortBy = "rating",
    limit = 20,
    autoFetch = true,
  } = options;

  const [state, setState] = useState<StoresState>({
    stores: [],
    total: 0,
    page: 1,
    totalPages: 1,
    loading: true,
    error: null,
  });

  const fetchStores = useCallback(
    async (page = 1) => {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(limit),
          sortBy,
        });

        if (category) {
          params.append("category", category);
        }
        if (query) {
          params.append("query", query);
        }

        const response = await fetch(`/api/stores?${params}`);
        const data = await response.json();

        if (!data.success) {
          throw new Error(data.error || "Failed to fetch stores");
        }

        setState({
          stores: data.data.stores,
          total: data.data.total,
          page: data.data.page,
          totalPages: data.data.totalPages,
          loading: false,
          error: null,
        });
      } catch (error) {
        setState((prev) => ({
          ...prev,
          loading: false,
          error: error instanceof Error ? error.message : "Unknown error",
        }));
      }
    },
    [category, query, sortBy, limit]
  );

  useEffect(() => {
    if (autoFetch) {
      fetchStores(1);
    }
  }, [fetchStores, autoFetch]);

  const goToPage = useCallback(
    (page: number) => {
      if (page >= 1 && page <= state.totalPages) {
        fetchStores(page);
      }
    },
    [fetchStores, state.totalPages]
  );

  const refresh = useCallback(() => {
    fetchStores(state.page);
  }, [fetchStores, state.page]);

  return {
    ...state,
    fetchStores,
    goToPage,
    refresh,
    hasNextPage: state.page < state.totalPages,
    hasPrevPage: state.page > 1,
  };
}
