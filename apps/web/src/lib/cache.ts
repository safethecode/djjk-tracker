interface CacheEntry<T> {
  data: T;
  expiry: number;
  createdAt: number;
}

interface CacheStats {
  hits: number;
  misses: number;
  size: number;
}

class MemoryCache {
  private readonly store: Map<string, CacheEntry<unknown>> = new Map();
  private readonly stats: CacheStats = { hits: 0, misses: 0, size: 0 };
  private readonly maxSize: number;

  constructor(maxSize = 1000) {
    this.maxSize = maxSize;
  }

  set<T>(key: string, data: T, ttlMs: number): void {
    if (this.store.size >= this.maxSize) {
      const oldestKey = this.store.keys().next().value;
      if (oldestKey) {
        this.store.delete(oldestKey);
      }
    }

    this.store.set(key, {
      data,
      expiry: Date.now() + ttlMs,
      createdAt: Date.now(),
    });
    this.stats.size = this.store.size;
  }

  get<T>(key: string): T | null {
    const entry = this.store.get(key) as CacheEntry<T> | undefined;

    if (!entry) {
      this.stats.misses++;
      return null;
    }

    if (Date.now() > entry.expiry) {
      this.store.delete(key);
      this.stats.misses++;
      this.stats.size = this.store.size;
      return null;
    }

    this.stats.hits++;
    return entry.data;
  }

  delete(key: string): boolean {
    const deleted = this.store.delete(key);
    this.stats.size = this.store.size;
    return deleted;
  }

  invalidate(pattern: string): number {
    let count = 0;
    for (const key of this.store.keys()) {
      if (key.startsWith(pattern)) {
        this.store.delete(key);
        count++;
      }
    }
    this.stats.size = this.store.size;
    return count;
  }

  clear(): void {
    this.store.clear();
    this.stats.size = 0;
  }

  cleanup(): number {
    const now = Date.now();
    let count = 0;
    for (const [key, entry] of this.store.entries()) {
      if (now > entry.expiry) {
        this.store.delete(key);
        count++;
      }
    }
    this.stats.size = this.store.size;
    return count;
  }

  getStats(): CacheStats {
    return { ...this.stats };
  }

  has(key: string): boolean {
    const entry = this.store.get(key);
    if (!entry) {
      return false;
    }
    if (Date.now() > entry.expiry) {
      this.store.delete(key);
      return false;
    }
    return true;
  }
}

export const cache = new MemoryCache();

export const CACHE_TTL = {
  STORES: 60 * 60 * 1000,
  INVENTORY: 5 * 60 * 1000,
  SOCIAL: 15 * 60 * 1000,
  SEARCH: 30 * 60 * 1000,
  MAP_API: 60 * 60 * 1000,
  SCRAPING: 10 * 60 * 1000,
} as const;

export const cacheKey = {
  stores: () => "stores:all",
  store: (id: string) => `stores:${id}`,
  storesByCategory: (category: string) => `stores:category:${category}`,
  nearbyStores: (lat: number, lng: number, radius: number) =>
    `stores:nearby:${lat.toFixed(4)}:${lng.toFixed(4)}:${radius}`,
  searchStores: (query: string) => `stores:search:${query}`,
  inventory: (storeId: string) => `inventory:${storeId}`,
  inventoryBatch: (storeIds: string[]) =>
    `inventory:batch:${storeIds.sort().join(",")}`,
  social: (platform: string) => `social:${platform}`,
  kakaoSearch: (query: string) => `kakao:search:${query}`,
  naverSearch: (query: string) => `naver:search:${query}`,
  scraping: (source: string, key: string) => `scraping:${source}:${key}`,
};

export async function withCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  ttlMs: number
): Promise<T> {
  const cached = cache.get<T>(key);
  if (cached !== null) {
    return cached;
  }

  const data = await fetcher();
  cache.set(key, data, ttlMs);
  return data;
}

if (typeof window === "undefined") {
  setInterval(() => {
    cache.cleanup();
  }, 60 * 1000);
}
