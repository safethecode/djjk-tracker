import type { Coordinates, Store, StoreCategory } from "@/types/store";
import { CACHE_TTL, cacheKey, withCache } from "../cache";

const KAKAO_REST_API_KEY = process.env.KAKAO_REST_API_KEY;
const KAKAO_BASE_URL = "https://dapi.kakao.com/v2/local";

export interface KakaoPlaceResult {
  id: string;
  place_name: string;
  category_name: string;
  category_group_code: string;
  category_group_name: string;
  phone: string;
  address_name: string;
  road_address_name: string;
  x: string;
  y: string;
  place_url: string;
  distance?: string;
}

export interface KakaoSearchResponse {
  meta: {
    total_count: number;
    pageable_count: number;
    is_end: boolean;
    same_name?: {
      region: string[];
      keyword: string;
      selected_region: string;
    };
  };
  documents: KakaoPlaceResult[];
}

export interface KakaoAddressResult {
  address_name: string;
  region_1depth_name: string;
  region_2depth_name: string;
  region_3depth_name: string;
  mountain_yn: string;
  main_address_no: string;
  sub_address_no: string;
}

export interface KakaoRoadAddressResult {
  address_name: string;
  region_1depth_name: string;
  region_2depth_name: string;
  region_3depth_name: string;
  road_name: string;
  underground_yn: string;
  main_building_no: string;
  sub_building_no: string;
  building_name: string;
  zone_no: string;
}

export function isKakaoApiAvailable(): boolean {
  return !!KAKAO_REST_API_KEY;
}

export async function searchPlacesByKeyword(
  query: string,
  options?: {
    x?: number;
    y?: number;
    radius?: number;
    page?: number;
    size?: number;
    sort?: "accuracy" | "distance";
  }
): Promise<KakaoSearchResponse> {
  if (!KAKAO_REST_API_KEY) {
    console.warn("Kakao REST API key not found");
    return {
      meta: { total_count: 0, pageable_count: 0, is_end: true },
      documents: [],
    };
  }

  const cacheKeyStr = cacheKey.kakaoSearch(
    `keyword:${query}:${JSON.stringify(options)}`
  );

  return withCache(
    cacheKeyStr,
    async () => {
      const params = new URLSearchParams({ query });

      if (options?.x) {
        params.append("x", String(options.x));
      }
      if (options?.y) {
        params.append("y", String(options.y));
      }
      if (options?.radius) {
        params.append("radius", String(Math.min(options.radius, 20_000)));
      }
      if (options?.page) {
        params.append("page", String(options.page));
      }
      if (options?.size) {
        params.append("size", String(Math.min(options.size, 15)));
      }
      if (options?.sort) {
        params.append("sort", options.sort);
      }

      const response = await fetch(
        `${KAKAO_BASE_URL}/search/keyword.json?${params}`,
        {
          headers: {
            Authorization: `KakaoAK ${KAKAO_REST_API_KEY}`,
          },
          cache: "no-store",
        }
      );

      if (!response.ok) {
        console.error(
          "Kakao API error:",
          response.status,
          await response.text()
        );
        return {
          meta: { total_count: 0, pageable_count: 0, is_end: true },
          documents: [],
        };
      }

      return response.json();
    },
    CACHE_TTL.MAP_API
  );
}

export async function searchPlacesByCategory(
  categoryCode: string,
  options: {
    x: number;
    y: number;
    radius?: number;
    page?: number;
    size?: number;
    sort?: "accuracy" | "distance";
  }
): Promise<KakaoSearchResponse> {
  if (!KAKAO_REST_API_KEY) {
    console.warn("Kakao REST API key not found");
    return {
      meta: { total_count: 0, pageable_count: 0, is_end: true },
      documents: [],
    };
  }

  const cacheKeyStr = cacheKey.kakaoSearch(
    `category:${categoryCode}:${JSON.stringify(options)}`
  );

  return withCache(
    cacheKeyStr,
    async () => {
      const params = new URLSearchParams({
        category_group_code: categoryCode,
        x: String(options.x),
        y: String(options.y),
      });

      if (options.radius) {
        params.append("radius", String(Math.min(options.radius, 20_000)));
      }
      if (options.page) {
        params.append("page", String(options.page));
      }
      if (options.size) {
        params.append("size", String(Math.min(options.size, 15)));
      }
      if (options.sort) {
        params.append("sort", options.sort);
      }

      const response = await fetch(
        `${KAKAO_BASE_URL}/search/category.json?${params}`,
        {
          headers: {
            Authorization: `KakaoAK ${KAKAO_REST_API_KEY}`,
          },
          cache: "no-store",
        }
      );

      if (!response.ok) {
        console.error("Kakao API error:", response.status);
        return {
          meta: { total_count: 0, pageable_count: 0, is_end: true },
          documents: [],
        };
      }

      return response.json();
    },
    CACHE_TTL.MAP_API
  );
}

export async function coordToAddress(
  x: number,
  y: number
): Promise<{
  address?: KakaoAddressResult;
  road_address?: KakaoRoadAddressResult;
} | null> {
  if (!KAKAO_REST_API_KEY) {
    console.warn("Kakao REST API key not found");
    return null;
  }

  const cacheKeyStr = cacheKey.kakaoSearch(`coord:${x}:${y}`);

  return withCache(
    cacheKeyStr,
    async () => {
      const params = new URLSearchParams({
        x: String(x),
        y: String(y),
      });

      const response = await fetch(
        `${KAKAO_BASE_URL}/geo/coord2address.json?${params}`,
        {
          headers: {
            Authorization: `KakaoAK ${KAKAO_REST_API_KEY}`,
          },
          cache: "no-store",
        }
      );

      if (!response.ok) {
        console.error("Kakao API error:", response.status);
        return null;
      }

      const data = await response.json();
      return data.documents?.[0] || null;
    },
    CACHE_TTL.MAP_API
  );
}

export async function addressToCoord(
  address: string
): Promise<Coordinates | null> {
  if (!KAKAO_REST_API_KEY) {
    console.warn("Kakao REST API key not found");
    return null;
  }

  const cacheKeyStr = cacheKey.kakaoSearch(`address:${address}`);

  return withCache(
    cacheKeyStr,
    async () => {
      const params = new URLSearchParams({ query: address });

      const response = await fetch(
        `${KAKAO_BASE_URL}/search/address.json?${params}`,
        {
          headers: {
            Authorization: `KakaoAK ${KAKAO_REST_API_KEY}`,
          },
          cache: "no-store",
        }
      );

      if (!response.ok) {
        console.error("Kakao API error:", response.status);
        return null;
      }

      const data = await response.json();
      const doc = data.documents?.[0];

      if (!doc) {
        return null;
      }

      return {
        lat: Number.parseFloat(doc.y),
        lng: Number.parseFloat(doc.x),
      };
    },
    CACHE_TTL.MAP_API
  );
}

export async function searchDujjonkuStores(options?: {
  x?: number;
  y?: number;
  radius?: number;
}): Promise<KakaoPlaceResult[]> {
  const keywords = [
    "두쫀쿠",
    "두바이 초콜릿",
    "몬트쿠키",
    "쫀득 쿠키",
    "카타이피",
  ];
  const allResults: KakaoPlaceResult[] = [];
  const seenIds = new Set<string>();

  for (const keyword of keywords) {
    try {
      const result = await searchPlacesByKeyword(keyword, {
        ...options,
        size: 15,
        sort: options?.x ? "distance" : "accuracy",
      });

      for (const place of result.documents) {
        if (!seenIds.has(place.id)) {
          seenIds.add(place.id);
          allResults.push(place);
        }
      }
    } catch (error) {
      console.error(`Error searching for ${keyword}:`, error);
    }
  }

  return allResults;
}

export function kakaoPlaceToStore(place: KakaoPlaceResult): Partial<Store> {
  let category: StoreCategory = "cafe";
  const categoryName = place.category_name.toLowerCase();

  if (categoryName.includes("편의점")) {
    category = "convenience";
  } else if (
    categoryName.includes("백화점") ||
    categoryName.includes("쇼핑몰")
  ) {
    category = "department";
  } else if (
    categoryName.includes("베이커리") ||
    categoryName.includes("제과")
  ) {
    category = "bakery";
  } else if (
    categoryName.includes("대형마트") ||
    categoryName.includes("마트")
  ) {
    category = "mart";
  }

  let subCategory: string | undefined;
  if (category === "convenience") {
    if (place.place_name.includes("CU")) {
      subCategory = "CU";
    } else if (place.place_name.includes("GS25")) {
      subCategory = "GS25";
    } else if (
      place.place_name.includes("세븐일레븐") ||
      place.place_name.includes("7-Eleven")
    ) {
      subCategory = "7-Eleven";
    } else if (place.place_name.includes("이마트24")) {
      subCategory = "Emart24";
    }
  }

  return {
    id: `kakao_${place.id}`,
    name: place.place_name,
    category,
    subCategory,
    address: place.road_address_name || place.address_name,
    coordinates: {
      lat: Number.parseFloat(place.y),
      lng: Number.parseFloat(place.x),
    },
    phone: place.phone || undefined,
    products: ["두쫀쿠"],
    avgPrice: 0,
    rating: 0,
    reviewCount: 0,
    verified: false,
    source: "kakao",
    externalId: place.id,
  };
}

export async function findNearbyStores(
  lat: number,
  lng: number,
  radius = 5000
): Promise<Partial<Store>[]> {
  const results: Partial<Store>[] = [];

  const dujjonkuResults = await searchDujjonkuStores({
    x: lng,
    y: lat,
    radius,
  });
  for (const place of dujjonkuResults) {
    results.push(kakaoPlaceToStore(place));
  }

  const cafeResults = await searchPlacesByCategory("CE7", {
    x: lng,
    y: lat,
    radius,
    size: 15,
  });
  for (const place of cafeResults.documents) {
    if (!results.some((r) => r.externalId === place.id)) {
      results.push(kakaoPlaceToStore(place));
    }
  }

  const convResults = await searchPlacesByCategory("CS2", {
    x: lng,
    y: lat,
    radius,
    size: 15,
  });
  for (const place of convResults.documents) {
    if (!results.some((r) => r.externalId === place.id)) {
      results.push(kakaoPlaceToStore(place));
    }
  }

  return results;
}
