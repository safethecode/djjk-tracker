export type InventoryStatus =
  | "available"
  | "low_stock"
  | "sold_out"
  | "unknown";

export type InventorySource = "system" | "community" | "api";

export interface Inventory {
  storeId: string;
  status: InventoryStatus;
  waitTime?: number;
  stockLevel?: number;
  confidence: number;
  source: InventorySource;
  lastReported: number;
  reportCount: number;
}

export interface StoreWithInventory {
  storeId: string;
  storeName: string;
  category: string;
  address: string;
  coordinates: { lat: number; lng: number };
  inventory: Inventory;
  distance?: number;
}

export type ReportType =
  | "inventory"
  | "wait_time"
  | "new_store"
  | "correction"
  | "closure";

export interface Report {
  id: string;
  storeId: string;
  userId: string;
  type: ReportType;
  data: ReportData;
  upvotes: number;
  downvotes: number;
  verified: boolean;
  createdAt: number;
}

export interface ReportData {
  status?: InventoryStatus;
  waitTime?: number;
  stockLevel?: number;
  comment?: string;
  storeName?: string;
  storeAddress?: string;
  storeCategory?: string;
  field?: string;
  oldValue?: string;
  newValue?: string;
}

export interface CreateReportRequest {
  storeId: string;
  type: ReportType;
  data: ReportData;
}

export const INVENTORY_STATUS_LABELS: Record<InventoryStatus, string> = {
  available: "구매 가능",
  low_stock: "재고 부족",
  sold_out: "품절",
  unknown: "확인 필요",
};

export const INVENTORY_STATUS_COLORS: Record<InventoryStatus, string> = {
  available: "#22c55e",
  low_stock: "#f59e0b",
  sold_out: "#ef4444",
  unknown: "#6b7280",
};

export const INVENTORY_STATUS_BG_COLORS: Record<InventoryStatus, string> = {
  available: "#dcfce7",
  low_stock: "#fef3c7",
  sold_out: "#fee2e2",
  unknown: "#f3f4f6",
};

export type ConfidenceLevel = "high" | "medium" | "low";

export function getConfidenceLevel(confidence: number): ConfidenceLevel {
  if (confidence >= 70) {
    return "high";
  }
  if (confidence >= 40) {
    return "medium";
  }
  return "low";
}

export const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = {
  high: "신뢰도 높음",
  medium: "신뢰도 보통",
  low: "신뢰도 낮음",
};

export const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  inventory: "재고 상태",
  wait_time: "대기 시간",
  new_store: "새 매장",
  correction: "정보 수정",
  closure: "폐업 신고",
};

export const REPORT_REWARDS: Record<ReportType, number> = {
  inventory: 10,
  wait_time: 10,
  new_store: 50,
  correction: 20,
  closure: 30,
};
