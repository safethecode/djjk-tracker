import type {
  CreateReportRequest,
  Inventory,
  InventoryStatus,
  Report,
  StoreWithInventory,
} from "@/types/inventory";
import { CACHE_TTL, cache, cacheKey } from "./cache";
import { scrapeCUInventory, scrapeGS25Inventory } from "./external/scraper";
import { calculateDistance, getAllStores } from "./stores";

const inventoryStore = new Map<string, Inventory>();
const reportStore = new Map<string, Report>();

export async function getInventory(storeId: string): Promise<Inventory> {
  const cached = cache.get<Inventory>(cacheKey.inventory(storeId));
  if (cached) {
    return cached;
  }

  let inventory = inventoryStore.get(storeId);

  if (!inventory) {
    inventory = generateInitialInventory(storeId);
    inventoryStore.set(storeId, inventory);
  }

  const age = Date.now() - inventory.lastReported;
  if (age > 30 * 60 * 1000) {
    inventory.confidence = Math.max(
      10,
      inventory.confidence - Math.floor(age / (10 * 60 * 1000)) * 5
    );
  }

  cache.set(cacheKey.inventory(storeId), inventory, CACHE_TTL.INVENTORY);
  return inventory;
}

export async function getBatchInventory(
  storeIds: string[]
): Promise<Record<string, Inventory>> {
  const result: Record<string, Inventory> = {};

  await Promise.all(
    storeIds.map(async (id) => {
      result[id] = await getInventory(id);
    })
  );

  return result;
}

export async function updateInventory(
  storeId: string,
  update: Partial<Omit<Inventory, "storeId">>
): Promise<Inventory> {
  const current = await getInventory(storeId);

  const updated: Inventory = {
    ...current,
    ...update,
    storeId,
    lastReported: Date.now(),
  };

  inventoryStore.set(storeId, updated);
  cache.delete(cacheKey.inventory(storeId));

  return updated;
}

export async function createReport(
  userId: string,
  request: CreateReportRequest
): Promise<Report> {
  const report: Report = {
    id: `report_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
    storeId: request.storeId,
    userId,
    type: request.type,
    data: request.data,
    upvotes: 0,
    downvotes: 0,
    verified: false,
    createdAt: Date.now(),
  };

  reportStore.set(report.id, report);

  if (request.type === "inventory" && request.data.status) {
    await applyReportToInventory(request.storeId, request.data);
  }

  return report;
}

export async function voteReport(
  reportId: string,
  _userId: string,
  voteType: "up" | "down"
): Promise<Report | null> {
  const report = reportStore.get(reportId);
  if (!report) {
    return null;
  }

  if (voteType === "up") {
    report.upvotes++;
  } else {
    report.downvotes++;
  }

  const inventory = await getInventory(report.storeId);
  const voteScore = report.upvotes - report.downvotes;

  if (voteScore >= 3 && !report.verified) {
    report.verified = true;
    inventory.confidence = Math.min(100, inventory.confidence + 20);
    inventoryStore.set(report.storeId, inventory);
  }

  reportStore.set(reportId, report);
  return report;
}

async function applyReportToInventory(
  storeId: string,
  data: { status?: InventoryStatus; waitTime?: number; stockLevel?: number }
): Promise<void> {
  const current = await getInventory(storeId);

  const newConfidence = Math.min(100, current.confidence + 15);

  await updateInventory(storeId, {
    status: data.status || current.status,
    waitTime: data.waitTime ?? current.waitTime,
    stockLevel: data.stockLevel ?? current.stockLevel,
    confidence: newConfidence,
    source: "community",
    reportCount: current.reportCount + 1,
  });
}

export function getStoreReports(storeId: string, limit = 10): Report[] {
  const reports: Report[] = [];

  for (const report of reportStore.values()) {
    if (report.storeId === storeId) {
      reports.push(report);
    }
  }

  return reports.sort((a, b) => b.createdAt - a.createdAt).slice(0, limit);
}

export async function getNearbyStoresWithInventory(
  lat: number,
  lng: number,
  radius = 5000,
  limit = 20
): Promise<StoreWithInventory[]> {
  const stores = await getAllStores();
  const result: StoreWithInventory[] = [];

  const nearbyStores = stores
    .filter((store) => store.category !== "online")
    .map((store) => ({
      ...store,
      distance: calculateDistance(
        lat,
        lng,
        store.coordinates.lat,
        store.coordinates.lng
      ),
    }))
    .filter((store) => store.distance <= radius)
    .sort((a, b) => a.distance - b.distance)
    .slice(0, limit);

  for (const store of nearbyStores) {
    const inventory = await getInventory(store.id);
    result.push({
      storeId: store.id,
      storeName: store.name,
      category: store.category,
      address: store.address,
      coordinates: store.coordinates,
      inventory,
      distance: Math.round(store.distance),
    });
  }

  return result;
}

export async function syncInventoryFromScraping(): Promise<number> {
  const updated = 0;

  try {
    const _cuData = await scrapeCUInventory();
    const _gs25Data = await scrapeGS25Inventory();
  } catch (error) {
    console.error("Inventory sync error:", error);
  }

  return updated;
}

function generateInitialInventory(storeId: string): Inventory {
  const statuses: InventoryStatus[] = [
    "available",
    "available",
    "available",
    "low_stock",
    "sold_out",
  ];
  const randomStatus =
    statuses[Math.floor(Math.random() * statuses.length)] || "available";

  const hour = new Date().getHours();
  let status: InventoryStatus = randomStatus;

  if (
    ((hour >= 12 && hour <= 14) || (hour >= 18 && hour <= 20)) &&
    Math.random() > 0.6
  ) {
    status = Math.random() > 0.5 ? "sold_out" : "low_stock";
  }

  if (hour >= 9 && hour <= 11 && Math.random() > 0.3) {
    status = "available";
  }

  return {
    storeId,
    status,
    waitTime:
      status === "available" ? undefined : Math.floor(Math.random() * 30) + 5,
    stockLevel: status === "available" ? 80 : status === "low_stock" ? 30 : 0,
    confidence: 50,
    source: "system",
    lastReported: Date.now() - Math.floor(Math.random() * 30 * 60 * 1000),
    reportCount: 0,
  };
}

export async function getInventoryStats(): Promise<{
  total: number;
  available: number;
  lowStock: number;
  soldOut: number;
  unknown: number;
  avgConfidence: number;
}> {
  const stores = await getAllStores();
  let available = 0;
  let lowStock = 0;
  let soldOut = 0;
  let unknown = 0;
  let totalConfidence = 0;

  for (const store of stores) {
    if (store.category === "online") {
      continue;
    }

    const inventory = await getInventory(store.id);
    totalConfidence += inventory.confidence;

    switch (inventory.status) {
      case "available":
        available++;
        break;
      case "low_stock":
        lowStock++;
        break;
      case "sold_out":
        soldOut++;
        break;
      default:
        unknown++;
    }
  }

  const offlineCount = stores.filter((s) => s.category !== "online").length;

  return {
    total: offlineCount,
    available,
    lowStock,
    soldOut,
    unknown,
    avgConfidence:
      offlineCount > 0 ? Math.round(totalConfidence / offlineCount) : 0,
  };
}
