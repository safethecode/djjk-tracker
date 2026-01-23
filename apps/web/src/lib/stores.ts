import storesSeedData from "@/data/stores-seed.json";
import type {
  DataSource,
  NearbySearchOptions,
  Store,
  StoreCategory,
  StoreSearchOptions,
  StoreSearchResult,
  StoreSummary,
} from "@/types/store";
import { CACHE_TTL, cache, cacheKey, withCache } from "./cache";

const seedStores: Store[] = storesSeedData.stores.map((store) => ({
  ...store,
  category: store.category as StoreCategory,
  source: store.source as DataSource,
  createdAt: Date.now(),
  updatedAt: Date.now(),
}));

export function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6_371_000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function toRad(deg: number): number {
  return deg * (Math.PI / 180);
}

export async function getAllStores(): Promise<Store[]> {
  return withCache(
    cacheKey.stores(),
    async () => {
      return seedStores;
    },
    CACHE_TTL.STORES
  );
}

export async function getStoreById(id: string): Promise<Store | null> {
  return withCache(
    cacheKey.store(id),
    async () => {
      const stores = await getAllStores();
      return stores.find((store) => store.id === id) || null;
    },
    CACHE_TTL.STORES
  );
}

export async function getStoresByCategory(
  category: StoreCategory
): Promise<Store[]> {
  return withCache(
    cacheKey.storesByCategory(category),
    async () => {
      const stores = await getAllStores();
      return stores.filter((store) => store.category === category);
    },
    CACHE_TTL.STORES
  );
}

export async function searchStores(
  options: StoreSearchOptions
): Promise<StoreSearchResult> {
  const {
    query,
    category,
    subCategory,
    verified,
    sortBy = "rating",
    sortOrder = "desc",
    page = 1,
    limit = 20,
  } = options;

  const cacheKeyStr = cacheKey.searchStores(JSON.stringify(options));

  return withCache(
    cacheKeyStr,
    async () => {
      let stores = await getAllStores();

      if (query) {
        const lowerQuery = query.toLowerCase();
        stores = stores.filter(
          (store) =>
            store.name.toLowerCase().includes(lowerQuery) ||
            store.address.toLowerCase().includes(lowerQuery) ||
            store.products.some((p) => p.toLowerCase().includes(lowerQuery))
        );
      }

      if (category) {
        stores = stores.filter((store) => store.category === category);
      }

      if (subCategory) {
        stores = stores.filter((store) => store.subCategory === subCategory);
      }

      if (verified !== undefined) {
        stores = stores.filter((store) => store.verified === verified);
      }

      stores.sort((a, b) => {
        let comparison = 0;
        switch (sortBy) {
          case "name":
            comparison = a.name.localeCompare(b.name);
            break;
          case "rating":
            comparison = b.rating - a.rating;
            break;
          case "price":
            comparison = a.avgPrice - b.avgPrice;
            break;
          case "createdAt":
            comparison = b.createdAt - a.createdAt;
            break;
        }
        return sortOrder === "asc" ? comparison : -comparison;
      });

      const total = stores.length;
      const totalPages = Math.ceil(total / limit);
      const offset = (page - 1) * limit;
      const paginatedStores = stores.slice(offset, offset + limit);

      const summaries: StoreSummary[] = paginatedStores.map((store) => ({
        id: store.id,
        name: store.name,
        category: store.category,
        subCategory: store.subCategory,
        address: store.address,
        coordinates: store.coordinates,
        rating: store.rating,
        avgPrice: store.avgPrice,
        isOpen: store.isOpen,
        verified: store.verified,
      }));

      return {
        stores: summaries,
        total,
        page,
        totalPages,
      };
    },
    CACHE_TTL.SEARCH
  );
}

export async function getNearbyStores(
  options: NearbySearchOptions
): Promise<StoreSummary[]> {
  const {
    lat,
    lng,
    radius = 5000,
    category,
    limit = 20,
    sortBy = "distance",
  } = options;

  const cacheKeyStr = cacheKey.nearbyStores(lat, lng, radius);

  return withCache(
    cacheKeyStr,
    async () => {
      let stores = await getAllStores();

      stores = stores.filter((store) => store.category !== "online");

      if (category) {
        stores = stores.filter((store) => store.category === category);
      }

      const storesWithDistance = stores
        .map((store) => ({
          ...store,
          distance: calculateDistance(
            lat,
            lng,
            store.coordinates.lat,
            store.coordinates.lng
          ),
        }))
        .filter((store) => store.distance <= radius);

      storesWithDistance.sort((a, b) => {
        switch (sortBy) {
          case "distance":
            return a.distance - b.distance;
          case "rating":
            return b.rating - a.rating;
          case "price":
            return a.avgPrice - b.avgPrice;
          default:
            return a.distance - b.distance;
        }
      });

      const limitedStores = storesWithDistance.slice(0, limit);

      return limitedStores.map((store) => ({
        id: store.id,
        name: store.name,
        category: store.category,
        subCategory: store.subCategory,
        address: store.address,
        coordinates: store.coordinates,
        rating: store.rating,
        avgPrice: store.avgPrice,
        distance: Math.round(store.distance),
        isOpen: store.isOpen,
        verified: store.verified,
      }));
    },
    CACHE_TTL.SEARCH
  );
}

export async function getStoreStats(): Promise<{
  total: number;
  byCategory: Record<string, number>;
  verified: number;
  avgRating: number;
}> {
  const stores = await getAllStores();

  const byCategory: Record<string, number> = {};
  let totalRating = 0;
  let verifiedCount = 0;

  for (const store of stores) {
    byCategory[store.category] = (byCategory[store.category] || 0) + 1;
    totalRating += store.rating;
    if (store.verified) {
      verifiedCount++;
    }
  }

  return {
    total: stores.length,
    byCategory,
    verified: verifiedCount,
    avgRating: totalRating / stores.length,
  };
}

export async function getPopularStores(limit = 10): Promise<StoreSummary[]> {
  const stores = await getAllStores();

  const scored = stores
    .filter((store) => store.category !== "online")
    .map((store) => ({
      ...store,
      score: store.rating * Math.log(store.reviewCount + 1),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);

  return scored.map((store) => ({
    id: store.id,
    name: store.name,
    category: store.category,
    subCategory: store.subCategory,
    address: store.address,
    coordinates: store.coordinates,
    rating: store.rating,
    avgPrice: store.avgPrice,
    isOpen: store.isOpen,
    verified: store.verified,
  }));
}

export async function addCommunityStore(
  storeData: Omit<
    Store,
    "id" | "createdAt" | "updatedAt" | "verified" | "source"
  >
): Promise<Store> {
  const newStore: Store = {
    ...storeData,
    id: `community_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    verified: false,
    source: "community",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };

  cache.invalidate("stores:");

  seedStores.push(newStore);

  return newStore;
}

export async function updateStore(
  id: string,
  updates: Partial<Omit<Store, "id" | "createdAt" | "source">>
): Promise<Store | null> {
  const storeIndex = seedStores.findIndex((s) => s.id === id);
  if (storeIndex === -1) {
    return null;
  }

  const existingStore = seedStores[storeIndex];
  if (!existingStore) {
    return null;
  }

  const updatedStore: Store = {
    ...existingStore,
    ...updates,
    updatedAt: Date.now(),
  };

  seedStores[storeIndex] = updatedStore;

  cache.invalidate("stores:");

  return updatedStore;
}

export function isStoreOpen(store: Store): boolean {
  if (!store.operatingHours) {
    return true;
  }

  const now = new Date();
  const day = now.getDay();
  const time = now.getHours() * 100 + now.getMinutes();

  const isWeekend = day === 0 || day === 6;
  const hours = isWeekend
    ? store.operatingHours.weekend
    : store.operatingHours.weekday;

  if (!hours) {
    return true;
  }

  const openParts = hours.open.split(":").map(Number);
  const closeParts = hours.close.split(":").map(Number);
  const openHour = openParts[0] ?? 0;
  const openMin = openParts[1] ?? 0;
  const closeHour = closeParts[0] ?? 23;
  const closeMin = closeParts[1] ?? 59;

  const openTime = openHour * 100 + openMin;
  let closeTime = closeHour * 100 + closeMin;

  if (closeTime === 2400 || closeTime === 0) {
    closeTime = 2359;
  }

  return time >= openTime && time <= closeTime;
}
