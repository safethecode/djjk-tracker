import { type NextRequest, NextResponse } from "next/server";
import {
  getBatchInventory,
  getInventory,
  getInventoryStats,
  getNearbyStoresWithInventory,
} from "@/lib/inventory";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const storeId = searchParams.get("storeId");
    if (storeId) {
      const inventory = await getInventory(storeId);
      return NextResponse.json({
        success: true,
        data: inventory,
      });
    }

    const storeIds = searchParams.get("storeIds");
    if (storeIds) {
      const ids = storeIds.split(",").filter(Boolean);
      if (ids.length === 0) {
        return NextResponse.json(
          { success: false, error: "No store IDs provided" },
          { status: 400 }
        );
      }

      const inventories = await getBatchInventory(ids);
      return NextResponse.json({
        success: true,
        data: inventories,
      });
    }

    const lat = searchParams.get("lat");
    const lng = searchParams.get("lng");
    if (lat && lng) {
      const radius = Number.parseInt(searchParams.get("radius") || "5000", 10);
      const limit = Number.parseInt(searchParams.get("limit") || "20", 10);

      const stores = await getNearbyStoresWithInventory(
        Number.parseFloat(lat),
        Number.parseFloat(lng),
        radius,
        limit
      );

      return NextResponse.json({
        success: true,
        data: {
          stores,
          total: stores.length,
          center: { lat: Number.parseFloat(lat), lng: Number.parseFloat(lng) },
          radius,
        },
      });
    }

    const stats = searchParams.get("stats");
    if (stats === "true") {
      const inventoryStats = await getInventoryStats();
      return NextResponse.json({
        success: true,
        data: inventoryStats,
      });
    }

    return NextResponse.json(
      {
        success: false,
        error: "Missing required parameters: storeId, storeIds, or lat/lng",
      },
      { status: 400 }
    );
  } catch (error) {
    console.error("Inventory API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch inventory",
      },
      { status: 500 }
    );
  }
}
