export type StoreCategory =
  | "cafe"
  | "convenience"
  | "department"
  | "bakery"
  | "popup"
  | "blood_donation"
  | "mart"
  | "online";

export type DataSource =
  | "kakao"
  | "naver"
  | "public_data"
  | "community"
  | "manual";

export type ConvenienceStoreBrand =
  | "CU"
  | "GS25"
  | "7-Eleven"
  | "Emart24"
  | "other";

export interface Coordinates {
  lat: number;
  lng: number;
}

export interface OperatingHours {
  weekday: { open: string; close: string };
  weekend: { open: string; close: string };
  holiday?: { open: string; close: string };
  note?: string;
}

export interface StoreProduct {
  name: string;
  price: number;
  available: boolean;
}

export interface Store {
  id: string;
  name: string;
  category: StoreCategory;
  subCategory?: string;

  address: string;
  addressDetail?: string;
  coordinates: Coordinates;

  phone?: string;
  website?: string;

  operatingHours?: OperatingHours;
  isOpen?: boolean;

  products: string[];
  avgPrice: number;

  rating: number;
  reviewCount: number;

  verified: boolean;
  source: DataSource;
  externalId?: string;
  createdAt: number;
  updatedAt: number;

  imageUrl?: string;
  thumbnailUrl?: string;
}

export interface StoreSummary {
  id: string;
  name: string;
  category: StoreCategory;
  subCategory?: string;
  address: string;
  coordinates: Coordinates;
  rating: number;
  avgPrice: number;
  distance?: number;
  isOpen?: boolean;
  verified: boolean;
}

export interface NearbySearchOptions {
  lat: number;
  lng: number;
  radius?: number;
  category?: StoreCategory;
  limit?: number;
  sortBy?: "distance" | "rating" | "price";
}

export interface StoreSearchOptions {
  query?: string;
  category?: StoreCategory;
  subCategory?: string;
  verified?: boolean;
  sortBy?: "name" | "rating" | "price" | "createdAt";
  sortOrder?: "asc" | "desc";
  page?: number;
  limit?: number;
}

export interface StoreSearchResult {
  stores: StoreSummary[];
  total: number;
  page: number;
  totalPages: number;
}

export interface StoreCategoryInfo {
  id: StoreCategory;
  label: string;
  icon: string;
  description: string;
}

export const STORE_CATEGORY_LABELS: Record<StoreCategory, string> = {
  cafe: "카페",
  convenience: "편의점",
  department: "백화점",
  bakery: "베이커리",
  popup: "팝업스토어",
  blood_donation: "헌혈의집",
  mart: "대형마트",
  online: "온라인",
};

export const STORE_CATEGORY_ICONS: Record<StoreCategory, string> = {
  cafe: "☕",
  convenience: "🏪",
  department: "🏬",
  bakery: "🥐",
  popup: "🎪",
  blood_donation: "🩸",
  mart: "🛒",
  online: "🌐",
};

export const CONVENIENCE_BRAND_COLORS: Record<ConvenienceStoreBrand, string> = {
  CU: "#652d90",
  GS25: "#0066b3",
  "7-Eleven": "#008f4c",
  Emart24: "#ffc600",
  other: "#6b7280",
};
