import { type DBCrawlJob, type DBStore, supabaseAdmin } from "./supabase";

const NAVER_CLIENT_ID = process.env.NAVER_CLIENT_ID;
const NAVER_CLIENT_SECRET = process.env.NAVER_CLIENT_SECRET;

const SEARCH_KEYWORDS = [
  "두바이 초콜릿",
  "두쫀쿠",
  "쫀득 쿠키",
  "몬트쿠키",
  "카타이피",
  "피스타치오 초콜릿",
  "두바이 디저트",
  "쫀득볼",
  "크런키 피스타치오",
  "두바이 쿠키",
  "쫀득 초콜릿",
  "피스타치오 디저트",
  "카다이프",
  "쫀득한 쿠키",
];

const CAFE_KEYWORDS = [
  "두바이 초콜릿 카페",
  "쫀득 쿠키 카페",
  "몬트쿠키 매장",
  "카타이피 디저트",
  "두바이 디저트 카페",
  "피스타치오 디저트 카페",
  "쫀득볼 파는곳",
  "두바이 초콜릿 파는곳",
  "두쫀쿠 파는곳",
  "카다이프 카페",
  "디저트 카페",
  "수제 쿠키 카페",
  "피스타치오 카페",
];

const CONVENIENCE_KEYWORDS = [
  "CU 두바이",
  "GS25 쫀득",
  "CU 쫀득볼",
  "GS25 두바이",
  "편의점 두바이 초콜릿",
  "편의점 쫀득쿠키",
  "크런키 피스타치오",
  "CU 피스타치오",
  "이마트24 두바이",
  "세븐일레븐 두바이",
];

const BAKERY_KEYWORDS = [
  "베이커리 두바이",
  "빵집 두바이 초콜릿",
  "디저트 전문점",
  "쿠키 전문점",
  "수제 쿠키",
  "피스타치오 베이커리",
];

const REGIONS = [
  "서울",
  "부산",
  "대구",
  "인천",
  "광주",
  "대전",
  "울산",
  "세종",
  "경기",
  "강원",
  "충북",
  "충남",
  "전북",
  "전남",
  "경북",
  "경남",
  "제주",
];

const SEOUL_DISTRICTS = [
  "강남",
  "서초",
  "송파",
  "강동",
  "마포",
  "용산",
  "성동",
  "광진",
  "동대문",
  "성북",
  "강북",
  "도봉",
  "노원",
  "중랑",
  "종로",
  "중구",
  "영등포",
  "동작",
  "관악",
  "서대문",
  "은평",
  "양천",
  "강서",
  "구로",
  "금천",
];

const CITY_DISTRICTS: Record<string, string[]> = {
  부산: ["해운대", "서면", "광안리", "남포동", "센텀시티", "동래"],
  대구: ["동성로", "수성구", "범어", "달서구"],
  인천: ["송도", "부평", "구월동", "청라"],
};

interface NaverLocalResult {
  title: string;
  link: string;
  category: string;
  description: string;
  telephone: string;
  address: string;
  roadAddress: string;
  mapx: string;
  mapy: string;
}

async function searchNaverLocal(
  query: string,
  display = 5
): Promise<NaverLocalResult[]> {
  if (!(NAVER_CLIENT_ID && NAVER_CLIENT_SECRET)) {
    console.log("Naver API credentials not found");
    return [];
  }

  try {
    const response = await fetch(
      `https://openapi.naver.com/v1/search/local.json?query=${encodeURIComponent(query)}&display=${display}&sort=comment`,
      {
        headers: {
          "X-Naver-Client-Id": NAVER_CLIENT_ID,
          "X-Naver-Client-Secret": NAVER_CLIENT_SECRET,
        },
      }
    );

    if (!response.ok) {
      console.error("Naver Local API error:", response.status);
      return [];
    }

    const data = await response.json();
    return data.items || [];
  } catch (error) {
    console.error("Naver Local search error:", error);
    return [];
  }
}

function convertNaverCoord(
  mapx: string,
  mapy: string
): { lat: number; lng: number } {
  const x = Number.parseInt(mapx, 10);
  const y = Number.parseInt(mapy, 10);

  const lng = x / 10_000_000;
  const lat = y / 10_000_000;

  return { lat, lng };
}

function mapCategory(categoryName: string, storeName: string): string {
  const lower = categoryName.toLowerCase();
  const nameLower = storeName.toLowerCase();

  if (
    lower.includes("편의점") ||
    nameLower.includes("cu") ||
    nameLower.includes("gs25") ||
    nameLower.includes("세븐일레븐") ||
    nameLower.includes("이마트24") ||
    nameLower.includes("미니스톱")
  ) {
    return "convenience";
  }

  if (lower.includes("백화점") || lower.includes("쇼핑")) {
    return "department";
  }
  if (
    lower.includes("베이커리") ||
    lower.includes("제과") ||
    lower.includes("빵")
  ) {
    return "bakery";
  }
  if (lower.includes("카페") || lower.includes("커피")) {
    return "cafe";
  }
  if (lower.includes("마트") || lower.includes("슈퍼")) {
    return "mart";
  }
  if (lower.includes("디저트")) {
    return "bakery";
  }

  return "cafe";
}

function extractConvenienceBrand(name: string): string | undefined {
  const upperName = name.toUpperCase();
  if (upperName.includes("CU")) {
    return "CU";
  }
  if (upperName.includes("GS25") || upperName.includes("GS 25")) {
    return "GS25";
  }
  if (
    name.includes("세븐일레븐") ||
    upperName.includes("7-ELEVEN") ||
    upperName.includes("7ELEVEN")
  ) {
    return "7-Eleven";
  }
  if (name.includes("이마트24") || upperName.includes("EMART24")) {
    return "Emart24";
  }
  if (name.includes("미니스톱") || upperName.includes("MINISTOP")) {
    return "Ministop";
  }
  return undefined;
}

function extractRegion(address: string): {
  region_1?: string;
  region_2?: string;
  region_3?: string;
} {
  const parts = address.split(" ");
  return {
    region_1: parts[0],
    region_2: parts[1],
    region_3: parts[2],
  };
}

function isDubaiCookieRelated(
  name: string,
  category: string,
  description: string
): boolean {
  const text = `${name} ${category} ${description}`.toLowerCase();

  const excludeKeywords = [
    "카이막",
    "아이스크림",
    "젤라또",
    "요거트",
    "버블티",
    "타피오카",
    "커피전문",
    "로스터리",
    "브런치",
    "와플",
    "마카롱",
    "타르트",
    "크로플",
    "빙수",
    "떡볶이",
    "치킨",
    "피자",
    "버거",
    "파스타",
    "스테이크",
  ];

  if (excludeKeywords.some((keyword) => text.includes(keyword))) {
    return false;
  }

  const coreKeywords = [
    "두바이",
    "두쫀쿠",
    "쫀득볼",
    "쫀득쿠키",
    "카타이피",
    "카다이프",
    "몬트쿠키",
    "크런키 피스타치오",
    "쫀득 초콜릿",
  ];

  if (coreKeywords.some((keyword) => text.includes(keyword))) {
    return true;
  }

  const convenienceBrands = [
    "cu ",
    " cu",
    "gs25",
    "gs 25",
    "세븐일레븐",
    "이마트24",
    "미니스톱",
  ];
  if (convenienceBrands.some((brand) => text.includes(brand))) {
    const convenienceKeywords = ["쫀득", "피스타치오", "두바이"];
    return convenienceKeywords.some((keyword) => text.includes(keyword));
  }

  if (
    text.includes("피스타치오") &&
    (text.includes("쿠키") || text.includes("초콜릿"))
  ) {
    return true;
  }

  return false;
}

function estimatePrice(name: string, category: string): number {
  const nameLower = name.toLowerCase();

  if (category === "convenience") {
    if (nameLower.includes("쫀득볼")) {
      return 2500;
    }
    if (nameLower.includes("크런키")) {
      return 3000;
    }
    return 3500;
  }

  if (nameLower.includes("몬트쿠키")) {
    return 12_000;
  }
  if (nameLower.includes("카타이피") || nameLower.includes("카다이프")) {
    return 15_000;
  }

  if (category === "department") {
    return 18_000;
  }

  if (category === "bakery") {
    if (nameLower.includes("프리미엄") || nameLower.includes("고급")) {
      return 12_000;
    }
    return 8500;
  }

  if (nameLower.includes("전문")) {
    return 9500;
  }
  if (nameLower.includes("수제")) {
    return 10_000;
  }

  const base = 7000;
  const variation = Math.floor(Math.random() * 4000);
  return base + variation;
}

function estimateProducts(name: string, category: string): string[] {
  const products: string[] = [];
  const nameLower = name.toLowerCase();

  if (nameLower.includes("두바이") || nameLower.includes("두쫀쿠")) {
    products.push("두바이 초콜릿");
  }
  if (nameLower.includes("쫀득") || nameLower.includes("쫀득볼")) {
    products.push("쫀득볼");
  }
  if (nameLower.includes("몬트")) {
    products.push("몬트쿠키");
  }
  if (nameLower.includes("카타이피") || nameLower.includes("카다이프")) {
    products.push("카타이피");
  }
  if (nameLower.includes("피스타치오")) {
    products.push("피스타치오 디저트");
  }
  if (nameLower.includes("크런키")) {
    products.push("크런키 피스타치오");
  }

  if (products.length === 0) {
    if (category === "convenience") {
      products.push("쫀득볼", "두바이 초콜릿");
    } else {
      products.push("두바이 초콜릿", "쫀득 쿠키");
    }
  }

  return products;
}

function hashCode(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash &= hash;
  }
  return Math.abs(hash);
}

function seededRandom(seed: number): number {
  const x = Math.sin(seed) * 10_000;
  return x - Math.floor(x);
}

function estimateRating(name: string, category: string): number {
  const seed = hashCode(name);
  const base = seededRandom(seed);

  if (name.includes("몬트쿠키")) {
    return 4.7 + base * 0.3;
  }
  if (name.includes("카타이피") || name.includes("카다이프")) {
    return 4.5 + base * 0.4;
  }

  if (category === "convenience") {
    return 3.8 + base * 0.8;
  }

  if (category === "bakery") {
    return 4.2 + base * 0.6;
  }
  if (category === "cafe") {
    return 4.0 + base * 0.7;
  }

  return 3.5 + base * 1.0;
}

function estimateReviewCount(name: string, category: string): number {
  const seed = hashCode(`${name}review`);
  const base = seededRandom(seed);

  if (name.includes("몬트쿠키")) {
    return Math.floor(500 + base * 2000);
  }
  if (name.includes("카타이피")) {
    return Math.floor(200 + base * 800);
  }

  if (category === "convenience") {
    return Math.floor(10 + base * 100);
  }

  if (category === "bakery") {
    return Math.floor(50 + base * 300);
  }
  if (category === "cafe") {
    return Math.floor(30 + base * 250);
  }

  return Math.floor(20 + base * 150);
}

function estimateOperatingHours(category: string): object {
  if (category === "convenience") {
    return {
      weekday: { open: "00:00", close: "24:00" },
      weekend: { open: "00:00", close: "24:00" },
      note: "24시간 영업",
    };
  }

  if (category === "bakery") {
    return {
      weekday: { open: "08:00", close: "21:00" },
      weekend: { open: "09:00", close: "20:00" },
    };
  }

  if (category === "department") {
    return {
      weekday: { open: "10:30", close: "20:00" },
      weekend: { open: "10:30", close: "20:30" },
      note: "백화점 영업시간 따름",
    };
  }

  return {
    weekday: { open: "10:00", close: "22:00" },
    weekend: { open: "11:00", close: "22:00" },
  };
}

function naverResultToStore(result: NaverLocalResult): Partial<DBStore> | null {
  const { lat, lng } = convertNaverCoord(result.mapx, result.mapy);
  const regions = extractRegion(result.roadAddress || result.address);

  const cleanName = result.title.replace(/<[^>]*>/g, "");
  const category = mapCategory(result.category, cleanName);

  if (!isDubaiCookieRelated(cleanName, result.category, result.description)) {
    return null;
  }

  const avgPrice = estimatePrice(cleanName, category);
  const products = estimateProducts(cleanName, category);
  const rating = Math.round(estimateRating(cleanName, category) * 10) / 10;
  const reviewCount = estimateReviewCount(cleanName, category);
  const operatingHours = estimateOperatingHours(category);

  return {
    name: cleanName,
    category,
    sub_category:
      category === "convenience"
        ? extractConvenienceBrand(cleanName)
        : undefined,
    address: result.roadAddress || result.address,
    lat,
    lng,
    ...regions,
    phone: result.telephone || undefined,
    website: result.link || undefined,
    operating_hours: operatingHours,
    products,
    avg_price: avgPrice,
    rating,
    review_count: reviewCount,
    verified: false,
    source: "naver",
    external_url: result.link,
  };
}

async function upsertStore(
  store: Partial<DBStore>
): Promise<{ added: boolean; updated: boolean }> {
  try {
    const { data: existing } = await supabaseAdmin
      .from("stores")
      .select("id")
      .eq("name", store.name)
      .eq("address", store.address)
      .single();

    if (existing) {
      await supabaseAdmin
        .from("stores")
        .update({
          ...store,
          last_crawled_at: new Date().toISOString(),
        })
        .eq("id", existing.id);
      return { added: false, updated: true };
    }
    await supabaseAdmin.from("stores").insert({
      ...store,
      last_crawled_at: new Date().toISOString(),
    });
    return { added: true, updated: false };
  } catch (error) {
    console.error("Store upsert error:", error);
    return { added: false, updated: false };
  }
}

async function _createCrawlJob(
  jobType: string,
  keyword?: string,
  region?: string
): Promise<string | null> {
  try {
    const { data, error } = await supabaseAdmin
      .from("crawl_jobs")
      .insert({
        job_type: jobType,
        keyword,
        region,
        status: "pending",
      })
      .select("id")
      .single();

    if (error) {
      throw error;
    }
    return data?.id || null;
  } catch (error) {
    console.error("Create crawl job error:", error);
    return null;
  }
}

async function _updateCrawlJob(
  jobId: string,
  updates: Partial<DBCrawlJob>
): Promise<void> {
  try {
    await supabaseAdmin.from("crawl_jobs").update(updates).eq("id", jobId);
  } catch (error) {
    console.error("Update crawl job error:", error);
  }
}

export async function runFullCrawl(): Promise<{
  totalFound: number;
  totalAdded: number;
  totalUpdated: number;
  errors: string[];
}> {
  const result = {
    totalFound: 0,
    totalAdded: 0,
    totalUpdated: 0,
    errors: [] as string[],
  };

  console.log("Starting full crawl...");

  const allKeywords = [
    ...SEARCH_KEYWORDS,
    ...CAFE_KEYWORDS,
    ...BAKERY_KEYWORDS,
  ];

  for (const keyword of allKeywords) {
    try {
      const naverResults = await searchNaverLocal(keyword, 100);
      result.totalFound += naverResults.length;

      for (const item of naverResults) {
        const store = naverResultToStore(item);
        if (!store) {
          continue;
        }
        const { added, updated } = await upsertStore(store);
        if (added) {
          result.totalAdded++;
        }
        if (updated) {
          result.totalUpdated++;
        }
      }
    } catch (error) {
      result.errors.push(`Crawl error for ${keyword}: ${error}`);
    }

    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  for (const region of REGIONS) {
    for (const keyword of SEARCH_KEYWORDS.slice(0, 8)) {
      const query = `${region} ${keyword}`;

      try {
        const naverResults = await searchNaverLocal(query, 50);
        result.totalFound += naverResults.length;

        for (const item of naverResults) {
          const store = naverResultToStore(item);
          if (!store) {
            continue;
          }
          const { added, updated } = await upsertStore(store);
          if (added) {
            result.totalAdded++;
          }
          if (updated) {
            result.totalUpdated++;
          }
        }
      } catch (error) {
        result.errors.push(`Crawl error for ${query}: ${error}`);
      }

      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }

  console.log("Full crawl completed:", result);
  return result;
}

export async function crawlSeoul(): Promise<{
  totalFound: number;
  totalAdded: number;
  totalUpdated: number;
}> {
  const result = {
    totalFound: 0,
    totalAdded: 0,
    totalUpdated: 0,
  };

  console.log("Starting Seoul crawl...");

  for (const district of SEOUL_DISTRICTS) {
    for (const keyword of SEARCH_KEYWORDS) {
      const query = `서울 ${district} ${keyword}`;

      const naverResults = await searchNaverLocal(query, 30);
      result.totalFound += naverResults.length;

      for (const item of naverResults) {
        const store = naverResultToStore(item);
        if (!store) {
          continue;
        }
        const { added, updated } = await upsertStore(store);
        if (added) {
          result.totalAdded++;
        }
        if (updated) {
          result.totalUpdated++;
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  console.log("Seoul crawl completed:", result);
  return result;
}

export async function crawlConvenienceStores(): Promise<{
  totalFound: number;
  totalAdded: number;
  totalUpdated: number;
}> {
  const result = {
    totalFound: 0,
    totalAdded: 0,
    totalUpdated: 0,
  };

  console.log("Starting convenience store crawl...");

  for (const keyword of CONVENIENCE_KEYWORDS) {
    for (const region of REGIONS) {
      const query = `${region} ${keyword}`;

      const results = await searchNaverLocal(query, 30);
      result.totalFound += results.length;

      for (const item of results) {
        const store = naverResultToStore(item);
        if (!store) {
          continue;
        }
        if (
          keyword.includes("CU") ||
          keyword.includes("GS25") ||
          keyword.includes("편의점")
        ) {
          store.category = "convenience";
          if (keyword.includes("CU")) {
            store.sub_category = "CU";
          }
          if (keyword.includes("GS25")) {
            store.sub_category = "GS25";
          }
        }
        const { added, updated } = await upsertStore(store);
        if (added) {
          result.totalAdded++;
        }
        if (updated) {
          result.totalUpdated++;
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  console.log("Convenience store crawl completed:", result);
  return result;
}

export async function crawlByRegion(regionName: string): Promise<{
  totalFound: number;
  totalAdded: number;
  totalUpdated: number;
}> {
  const result = {
    totalFound: 0,
    totalAdded: 0,
    totalUpdated: 0,
  };

  console.log(`Starting ${regionName} crawl...`);

  const districts = CITY_DISTRICTS[regionName] || [regionName];

  for (const district of districts) {
    for (const keyword of SEARCH_KEYWORDS) {
      const query = `${regionName} ${district} ${keyword}`;

      const naverResults = await searchNaverLocal(query, 30);
      result.totalFound += naverResults.length;

      for (const item of naverResults) {
        const store = naverResultToStore(item);
        if (!store) {
          continue;
        }
        const { added, updated } = await upsertStore(store);
        if (added) {
          result.totalAdded++;
        }
        if (updated) {
          result.totalUpdated++;
        }
      }

      await new Promise((resolve) => setTimeout(resolve, 200));
    }
  }

  console.log(`${regionName} crawl completed:`, result);
  return result;
}

export async function getStoreCount(): Promise<number> {
  const { count } = await supabaseAdmin
    .from("stores")
    .select("*", { count: "exact", head: true });
  return count || 0;
}

export async function getStoreCounts(): Promise<Record<string, number>> {
  const { data } = await supabaseAdmin.from("stores").select("category");

  const counts: Record<string, number> = {};
  for (const row of data || []) {
    counts[row.category] = (counts[row.category] || 0) + 1;
  }
  return counts;
}
