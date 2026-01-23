import type {
  NearbySearchOptions,
  Store,
  StoreCategory,
  StoreSearchOptions,
  StoreSearchResult,
  StoreSummary,
} from "@/types/store";
import {
  type DBInventory,
  type DBStore,
  supabase,
  supabaseAdmin,
} from "./supabase";

function dbStoreToApiStore(dbStore: DBStore): Store {
  return {
    id: dbStore.id,
    name: dbStore.name,
    category: dbStore.category as StoreCategory,
    subCategory: dbStore.sub_category,
    address: dbStore.address,
    addressDetail: dbStore.address_detail,
    coordinates: {
      lat: dbStore.lat || 0,
      lng: dbStore.lng || 0,
    },
    phone: dbStore.phone,
    website: dbStore.website,
    operatingHours: dbStore.operating_hours
      ? {
          weekday: dbStore.operating_hours.weekday || {
            open: "09:00",
            close: "21:00",
          },
          weekend: dbStore.operating_hours.weekend || {
            open: "10:00",
            close: "20:00",
          },
        }
      : undefined,
    isOpen: dbStore.is_open,
    products: dbStore.products || [],
    avgPrice: dbStore.avg_price,
    rating: dbStore.rating,
    reviewCount: dbStore.review_count,
    verified: dbStore.verified,
    source: dbStore.source as Store["source"],
    externalId: dbStore.external_id,
    imageUrl: dbStore.image_url,
    thumbnailUrl: dbStore.thumbnail_url,
    createdAt: new Date(dbStore.created_at).getTime(),
    updatedAt: new Date(dbStore.updated_at).getTime(),
  };
}

function dbStoreToSummary(dbStore: DBStore, distance?: number): StoreSummary {
  return {
    id: dbStore.id,
    name: dbStore.name,
    category: dbStore.category as StoreCategory,
    subCategory: dbStore.sub_category,
    address: dbStore.address,
    coordinates: {
      lat: dbStore.lat || 0,
      lng: dbStore.lng || 0,
    },
    rating: dbStore.rating,
    avgPrice: dbStore.avg_price,
    distance,
    isOpen: dbStore.is_open,
    verified: dbStore.verified,
  };
}

export async function getAllStoresFromDB(limit = 1000): Promise<Store[]> {
  const { data, error } = await supabase
    .from("stores")
    .select("*")
    .order("rating", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("getAllStoresFromDB error:", error);
    return [];
  }

  return (data || []).map(dbStoreToApiStore);
}

export async function getStoreByIdFromDB(id: string): Promise<Store | null> {
  const { data, error } = await supabase
    .from("stores")
    .select("*")
    .eq("id", id)
    .single();

  if (error || !data) {
    return null;
  }

  return dbStoreToApiStore(data);
}

export async function getStoresByCategoryFromDB(
  category: StoreCategory,
  limit = 100
): Promise<Store[]> {
  const { data, error } = await supabase
    .from("stores")
    .select("*")
    .eq("category", category)
    .order("rating", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("getStoresByCategoryFromDB error:", error);
    return [];
  }

  return (data || []).map(dbStoreToApiStore);
}

export async function searchStoresFromDB(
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

  let queryBuilder = supabase.from("stores").select("*", { count: "exact" });

  if (query) {
    queryBuilder = queryBuilder.or(
      `name.ilike.%${query}%,address.ilike.%${query}%`
    );
  }

  if (category) {
    queryBuilder = queryBuilder.eq("category", category);
  }

  if (subCategory) {
    queryBuilder = queryBuilder.eq("sub_category", subCategory);
  }

  if (verified !== undefined) {
    queryBuilder = queryBuilder.eq("verified", verified);
  }

  const ascending = sortOrder === "asc";
  switch (sortBy) {
    case "name":
      queryBuilder = queryBuilder.order("name", { ascending });
      break;
    case "rating":
      queryBuilder = queryBuilder.order("rating", { ascending });
      break;
    case "price":
      queryBuilder = queryBuilder.order("avg_price", { ascending });
      break;
    case "createdAt":
      queryBuilder = queryBuilder.order("created_at", { ascending });
      break;
  }

  const from = (page - 1) * limit;
  const to = from + limit - 1;
  queryBuilder = queryBuilder.range(from, to);

  const { data, error, count } = await queryBuilder;

  if (error) {
    console.error("searchStoresFromDB error:", error);
    return { stores: [], total: 0, page, totalPages: 0 };
  }

  const total = count || 0;
  const totalPages = Math.ceil(total / limit);

  return {
    stores: (data || []).map((s) => dbStoreToSummary(s)),
    total,
    page,
    totalPages,
  };
}

export async function getNearbyStoresFromDB(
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

  let queryBuilder = supabase
    .from("stores")
    .select("*")
    .not("lat", "is", null)
    .not("lng", "is", null)
    .neq("category", "online");

  if (category) {
    queryBuilder = queryBuilder.eq("category", category);
  }

  const { data, error } = await queryBuilder.limit(500);

  if (error) {
    console.error("getNearbyStoresFromDB error:", error);
    return [];
  }

  const storesWithDistance = (data || [])
    .map((store) => {
      const distance = calculateDistance(lat, lng, store.lat!, store.lng!);
      return { ...store, distance };
    })
    .filter((store) => store.distance <= radius)
    .sort((a, b) => {
      if (sortBy === "distance") {
        return a.distance - b.distance;
      }
      if (sortBy === "rating") {
        return b.rating - a.rating;
      }
      if (sortBy === "price") {
        return a.avg_price - b.avg_price;
      }
      return a.distance - b.distance;
    })
    .slice(0, limit);

  return storesWithDistance.map((s) =>
    dbStoreToSummary(s, Math.round(s.distance))
  );
}

function calculateDistance(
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

export async function getPopularStoresFromDB(
  limit = 10
): Promise<StoreSummary[]> {
  const { data, error } = await supabase
    .from("stores")
    .select("*")
    .neq("category", "online")
    .order("review_count", { ascending: false })
    .order("rating", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("getPopularStoresFromDB error:", error);
    return [];
  }

  return (data || []).map((s) => dbStoreToSummary(s));
}

export async function getStoreStatsFromDB(): Promise<{
  total: number;
  byCategory: Record<string, number>;
  verified: number;
  avgRating: number;
}> {
  const { data, error, count } = await supabase
    .from("stores")
    .select("category, verified, rating", { count: "exact" });

  if (error || !data) {
    return { total: 0, byCategory: {}, verified: 0, avgRating: 0 };
  }

  const byCategory: Record<string, number> = {};
  let verifiedCount = 0;
  let totalRating = 0;

  for (const store of data) {
    byCategory[store.category] = (byCategory[store.category] || 0) + 1;
    if (store.verified) {
      verifiedCount++;
    }
    totalRating += store.rating || 0;
  }

  return {
    total: count || data.length,
    byCategory,
    verified: verifiedCount,
    avgRating: data.length > 0 ? totalRating / data.length : 0,
  };
}

export async function getInventoryFromDB(
  storeId: string
): Promise<DBInventory | null> {
  const { data, error } = await supabase
    .from("inventory")
    .select("*")
    .eq("store_id", storeId)
    .single();

  if (error) {
    return null;
  }
  return data;
}

export async function updateInventoryInDB(
  storeId: string,
  status: DBInventory["status"],
  waitTime?: number,
  source = "system"
): Promise<boolean> {
  const { error } = await supabaseAdmin.from("inventory").upsert(
    {
      store_id: storeId,
      status,
      wait_time: waitTime,
      source,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "store_id" }
  );

  return !error;
}

export async function addUserReport(report: {
  storeId?: string;
  storeName?: string;
  storeAddress?: string;
  status?: string;
  waitTime?: number;
  reportType: string;
  notes?: string;
}): Promise<boolean> {
  const { error } = await supabase.from("user_reports").insert({
    store_id: report.storeId,
    store_name: report.storeName,
    store_address: report.storeAddress,
    status: report.status,
    wait_time: report.waitTime,
    report_type: report.reportType,
    notes: report.notes,
  });

  return !error;
}

export async function getStoresForStocks(limit = 100): Promise<
  (Store & {
    stockCategory: string;
    ticker: string;
  })[]
> {
  const stores = await getAllStoresFromDB(limit);

  return stores.map((store) => ({
    ...store,
    stockCategory: mapStoreToStockCategory(store),
    ticker: generateTicker(store.name, store.id),
  }));
}

function mapStoreToStockCategory(store: Store): string {
  if (store.category === "convenience" || store.category === "mart") {
    return "etf";
  }
  if (
    store.category === "popup" ||
    store.category === "online" ||
    store.category === "blood_donation"
  ) {
    return "theme";
  }
  if (store.reviewCount >= 1000 && store.rating >= 4.7) {
    return "bluechip";
  }
  if (store.reviewCount >= 500 || store.rating >= 4.5) {
    return "mid";
  }
  return "small";
}

function generateTicker(name: string, id: string): string {
  if (name.includes("CU")) {
    return "CU";
  }
  if (name.includes("GS25")) {
    return "GS25";
  }
  if (name.includes("몬트쿠키")) {
    return "MONT";
  }
  if (name.includes("더현대")) {
    return "HYUN";
  }
  if (name.includes("홈플러스")) {
    return "HPLS";
  }
  if (name.includes("쿠팡")) {
    return "CPNG";
  }
  if (name.includes("적십자")) {
    return "BLOD";
  }

  const idPart = id.split("_")[0]?.toUpperCase()?.slice(0, 4) || "";
  if (idPart.length >= 2) {
    return idPart;
  }

  return (
    name
      .replace(/[^a-zA-Z가-힣]/g, "")
      .slice(0, 4)
      .toUpperCase() || "DJJK"
  );
}
