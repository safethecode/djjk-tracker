"use client";

import { useCallback, useEffect, useState } from "react";
import type { StoreWithInventory } from "@/types/inventory";
import type {
  NearbySearchOptions,
  StoreCategory,
  StoreSummary,
} from "@/types/store";
import { useGeolocation } from "./useGeolocation";

interface UseNearbyStoresOptions {
  radius?: number;
  category?: StoreCategory;
  limit?: number;
  sortBy?: NearbySearchOptions["sortBy"];
  includeInventory?: boolean;
  autoFetch?: boolean;
}

interface NearbyStoresState {
  stores: (StoreSummary | StoreWithInventory)[];
  total: number;
  loading: boolean;
  error: string | null;
  center: { lat: number; lng: number } | null;
}

export function useNearbyStores(options: UseNearbyStoresOptions = {}) {
  const {
    radius = 5000,
    category,
    limit = 20,
    sortBy = "distance",
    includeInventory = false,
    autoFetch = true,
  } = options;

  const geo = useGeolocation();

  const [state, setState] = useState<NearbyStoresState>({
    stores: [],
    total: 0,
    loading: true,
    error: null,
    center: null,
  });

  const fetchNearbyStores = useCallback(
    async (lat: number, lng: number) => {
      setState((prev) => ({ ...prev, loading: true, error: null }));

      try {
        let endpoint: string;
        const params = new URLSearchParams({
          lat: String(lat),
          lng: String(lng),
          radius: String(radius),
          limit: String(limit),
          sortBy,
        });

        if (category) {
          params.append("category", category);
        }

        if (includeInventory) {
          endpoint = `/api/inventory?${params}`;
        } else {
          endpoint = `/api/stores/nearby?${params}`;
        }

        const response = await fetch(endpoint);
        const data = await response.json();

        if (!data.success) {
          throw new Error(data.error || "Failed to fetch nearby stores");
        }

        setState({
          stores: data.data.stores,
          total: data.data.total,
          loading: false,
          error: null,
          center: { lat, lng },
        });
      } catch (error) {
        setState((prev) => ({
          ...prev,
          loading: false,
          error: error instanceof Error ? error.message : "Unknown error",
        }));
      }
    },
    [radius, category, limit, sortBy, includeInventory]
  );

  useEffect(() => {
    if (autoFetch && !geo.loading && geo.latitude && geo.longitude) {
      fetchNearbyStores(geo.latitude, geo.longitude);
    }
  }, [autoFetch, geo.loading, geo.latitude, geo.longitude, fetchNearbyStores]);

  const searchAt = useCallback(
    (lat: number, lng: number) => {
      fetchNearbyStores(lat, lng);
    },
    [fetchNearbyStores]
  );

  const refresh = useCallback(() => {
    if (state.center) {
      fetchNearbyStores(state.center.lat, state.center.lng);
    } else if (geo.latitude && geo.longitude) {
      fetchNearbyStores(geo.latitude, geo.longitude);
    }
  }, [fetchNearbyStores, state.center, geo.latitude, geo.longitude]);

  return {
    ...state,
    geoLocation: geo,
    searchAt,
    refresh,
    isUsingDefaultLocation: geo.isUsingDefault,
  };
}
