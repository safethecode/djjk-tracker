import type { InventoryStatus, Store, StoreCategory } from "@/types";
import { CACHE_TTL, cache, cacheKey, withCache } from "../cache";

export interface ScrapedStoreData {
  name: string;
  address: string;
  status: InventoryStatus;
  waitTime?: number;
  lastUpdated: string;
  source: string;
}

export interface ScrapedSocialData {
  platform: string;
  hashtag: string;
  count: number;
  trend: "up" | "down" | "stable";
  timestamp: number;
}

function _getSimulatedDubaiCookieMapData(): ScrapedStoreData[] {
  const stores = [
    { name: "몬트쿠키 강남점", address: "서울시 강남구 강남대로 396" },
    { name: "카페노티드 성수점", address: "서울시 성동구 서울숲2길 44-13" },
    { name: "더현대 서울 팝업", address: "서울시 영등포구 여의대로 108" },
    { name: "이천 무명카페", address: "경기도 이천시 부발읍 경충대로 2091" },
    { name: "해운대 두쫀쿠 카페", address: "부산시 해운대구 해운대해변로 264" },
  ];

  const statuses: InventoryStatus[] = ["available", "low_stock", "sold_out"];
  const now = new Date();

  return stores.map((store) => ({
    name: store.name,
    address: store.address,
    status:
      statuses[Math.floor(Math.random() * statuses.length)] || "available",
    waitTime:
      Math.random() > 0.5 ? Math.floor(Math.random() * 60) + 5 : undefined,
    lastUpdated: now.toISOString(),
    source: "dubaicookiemap_simulated",
  }));
}

export async function scrapeCUInventory(
  productKeyword = "두쫀쿠"
): Promise<ScrapedStoreData[]> {
  const cacheKeyStr = cacheKey.scraping("cu", productKeyword);

  return withCache(
    cacheKeyStr,
    async () => {
      try {
        return getSimulatedConvenienceStoreData("CU", productKeyword);
      } catch (error) {
        console.warn("CU inventory scraping error:", error);
        return getSimulatedConvenienceStoreData("CU", productKeyword);
      }
    },
    CACHE_TTL.SCRAPING
  );
}

export async function scrapeGS25Inventory(
  productKeyword = "쫀득볼"
): Promise<ScrapedStoreData[]> {
  const cacheKeyStr = cacheKey.scraping("gs25", productKeyword);

  return withCache(
    cacheKeyStr,
    async () => {
      try {
        return getSimulatedConvenienceStoreData("GS25", productKeyword);
      } catch (error) {
        console.warn("GS25 inventory scraping error:", error);
        return getSimulatedConvenienceStoreData("GS25", productKeyword);
      }
    },
    CACHE_TTL.SCRAPING
  );
}

function getSimulatedConvenienceStoreData(
  brand: string,
  _product: string
): ScrapedStoreData[] {
  const locations = [
    { area: "강남역", lat: 37.498, lng: 127.027 },
    { area: "홍대입구", lat: 37.556, lng: 126.924 },
    { area: "신촌", lat: 37.556, lng: 126.937 },
    { area: "잠실", lat: 37.511, lng: 127.087 },
    { area: "명동", lat: 37.564, lng: 126.985 },
    { area: "이태원", lat: 37.535, lng: 126.995 },
    { area: "건대입구", lat: 37.54, lng: 127.07 },
    { area: "왕십리", lat: 37.561, lng: 127.038 },
  ];

  const statuses: InventoryStatus[] = [
    "available",
    "available",
    "low_stock",
    "sold_out",
  ];
  const now = new Date();

  return locations.map((loc) => ({
    name: `${brand} ${loc.area}점`,
    address: `서울시 ${loc.area} 인근`,
    status:
      statuses[Math.floor(Math.random() * statuses.length)] || "available",
    waitTime: undefined,
    lastUpdated: now.toISOString(),
    source: `${brand.toLowerCase()}_simulated`,
  }));
}

export async function scrapeInstagramHashtag(
  hashtag: string
): Promise<ScrapedSocialData> {
  const cacheKeyStr = cacheKey.scraping("instagram", hashtag);

  return withCache(
    cacheKeyStr,
    async () => {
      try {
        const baseCount = getBaseHashtagCount(hashtag);
        const variance = Math.floor(Math.random() * baseCount * 0.1);
        const count = baseCount + variance;

        const previousKey = `instagram_previous_${hashtag}`;
        const previousCount = cache.get<number>(previousKey) || count;
        cache.set(previousKey, count, CACHE_TTL.SOCIAL * 2);

        let trend: "up" | "down" | "stable" = "stable";
        if (count > previousCount * 1.02) {
          trend = "up";
        } else if (count < previousCount * 0.98) {
          trend = "down";
        }

        return {
          platform: "instagram",
          hashtag,
          count,
          trend,
          timestamp: Date.now(),
        };
      } catch (error) {
        console.warn("Instagram scraping error:", error);
        return {
          platform: "instagram",
          hashtag,
          count: getBaseHashtagCount(hashtag),
          trend: "stable",
          timestamp: Date.now(),
        };
      }
    },
    CACHE_TTL.SOCIAL
  );
}

function getBaseHashtagCount(hashtag: string): number {
  const baseCounts: Record<string, number> = {
    두쫀쿠: 180_000,
    두바이초콜릿: 150_000,
    몬트쿠키: 95_000,
    쫀득쿠키: 75_000,
    카타이피: 45_000,
    두바이디저트: 120_000,
  };

  return baseCounts[hashtag] || 50_000;
}

export async function scrapeTikTokHashtag(
  hashtag: string
): Promise<ScrapedSocialData> {
  const cacheKeyStr = cacheKey.scraping("tiktok", hashtag);

  return withCache(
    cacheKeyStr,
    async () => {
      const baseCount = getBaseTikTokCount(hashtag);
      const variance = Math.floor(Math.random() * baseCount * 0.15);

      return {
        platform: "tiktok",
        hashtag,
        count: baseCount + variance,
        trend: Math.random() > 0.3 ? "up" : "stable",
        timestamp: Date.now(),
      };
    },
    CACHE_TTL.SOCIAL
  );
}

function getBaseTikTokCount(hashtag: string): number {
  const baseCounts: Record<string, number> = {
    두쫀쿠: 2_500_000,
    두바이초콜릿: 1_800_000,
    몬트쿠키: 950_000,
    쫀득쿠키: 600_000,
  };

  return baseCounts[hashtag] || 500_000;
}

export async function scrapeNaverBlog(keyword: string): Promise<{
  postCount: number;
  recentPosts: Array<{ title: string; link: string; date: string }>;
}> {
  const cacheKeyStr = cacheKey.scraping("naver_blog", keyword);

  return withCache(
    cacheKeyStr,
    async () => {
      try {
        return {
          postCount: Math.floor(Math.random() * 10_000) + 50_000,
          recentPosts: [
            {
              title: `${keyword} 맛집 추천 BEST 5`,
              link: "https://blog.naver.com/example1",
              date: new Date().toISOString(),
            },
            {
              title: `${keyword} 어디서 살 수 있나요?`,
              link: "https://blog.naver.com/example2",
              date: new Date().toISOString(),
            },
            {
              title: `오늘의 ${keyword} 후기`,
              link: "https://blog.naver.com/example3",
              date: new Date().toISOString(),
            },
          ],
        };
      } catch (error) {
        console.warn("Naver blog scraping error:", error);
        return { postCount: 50_000, recentPosts: [] };
      }
    },
    CACHE_TTL.SOCIAL
  );
}

export async function collectSocialMetrics(keywords: string[]): Promise<{
  instagram: Record<string, ScrapedSocialData>;
  tiktok: Record<string, ScrapedSocialData>;
  totalMentions: number;
  overallTrend: "up" | "down" | "stable";
}> {
  const instagram: Record<string, ScrapedSocialData> = {};
  const tiktok: Record<string, ScrapedSocialData> = {};
  let totalMentions = 0;
  let upCount = 0;
  let downCount = 0;

  for (const keyword of keywords) {
    const [instaData, tiktokData] = await Promise.all([
      scrapeInstagramHashtag(keyword),
      scrapeTikTokHashtag(keyword),
    ]);

    instagram[keyword] = instaData;
    tiktok[keyword] = tiktokData;

    totalMentions += instaData.count + tiktokData.count;

    if (instaData.trend === "up") {
      upCount++;
    }
    if (instaData.trend === "down") {
      downCount++;
    }
    if (tiktokData.trend === "up") {
      upCount++;
    }
    if (tiktokData.trend === "down") {
      downCount++;
    }
  }

  let overallTrend: "up" | "down" | "stable" = "stable";
  if (upCount > downCount + keywords.length / 2) {
    overallTrend = "up";
  } else if (downCount > upCount + keywords.length / 2) {
    overallTrend = "down";
  }

  return {
    instagram,
    tiktok,
    totalMentions,
    overallTrend,
  };
}

export function scrapedDataToStore(data: ScrapedStoreData): Partial<Store> {
  return {
    name: data.name,
    address: data.address,
    category: "cafe" as StoreCategory,
    products: ["두쫀쿠"],
    avgPrice: 8000,
    rating: 4.0,
    reviewCount: 0,
    verified: false,
    source: "community",
  };
}

export async function runScrapingJob(): Promise<{
  storesUpdated: number;
  socialUpdated: boolean;
  errors: string[];
}> {
  const errors: string[] = [];
  let storesUpdated = 0;

  try {
    const cuData = await scrapeCUInventory();
    const gs25Data = await scrapeGS25Inventory();
    storesUpdated += cuData.length + gs25Data.length;
  } catch (error) {
    errors.push(`Convenience stores: ${error}`);
  }

  let socialUpdated = false;
  try {
    await collectSocialMetrics([
      "두쫀쿠",
      "두바이초콜릿",
      "몬트쿠키",
      "쫀득쿠키",
    ]);
    socialUpdated = true;
  } catch (error) {
    errors.push(`Social metrics: ${error}`);
  }

  return {
    storesUpdated,
    socialUpdated,
    errors,
  };
}
