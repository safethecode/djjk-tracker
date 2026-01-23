import { type NextRequest, NextResponse } from "next/server";
import {
  addCommunityStore,
  getPopularStores,
  getStoreStats,
  getStoresByCategory,
  searchStores,
} from "@/lib/stores";
import type { StoreCategory, StoreSearchOptions } from "@/types/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const query = searchParams.get("query") || undefined;
    const category = searchParams.get("category") as StoreCategory | undefined;
    const subCategory = searchParams.get("subCategory") || undefined;
    const verified = searchParams.get("verified")
      ? searchParams.get("verified") === "true"
      : undefined;
    const sortBy =
      (searchParams.get("sortBy") as StoreSearchOptions["sortBy"]) || "rating";
    const sortOrder =
      (searchParams.get("sortOrder") as "asc" | "desc") || "desc";
    const page = Number.parseInt(searchParams.get("page") || "1", 10);
    const limit = Number.parseInt(searchParams.get("limit") || "20", 10);
    const popular = searchParams.get("popular") === "true";
    const stats = searchParams.get("stats") === "true";

    if (stats) {
      const storeStats = await getStoreStats();
      return NextResponse.json({
        success: true,
        data: storeStats,
      });
    }

    if (popular) {
      const popularLimit = Number.parseInt(
        searchParams.get("limit") || "10",
        10
      );
      const popularStores = await getPopularStores(popularLimit);
      return NextResponse.json({
        success: true,
        data: {
          stores: popularStores,
          total: popularStores.length,
        },
      });
    }

    if (category && !query) {
      const stores = await getStoresByCategory(category);
      return NextResponse.json({
        success: true,
        data: {
          stores: stores.slice((page - 1) * limit, page * limit),
          total: stores.length,
          page,
          totalPages: Math.ceil(stores.length / limit),
        },
      });
    }

    const result = await searchStores({
      query,
      category,
      subCategory,
      verified,
      sortBy,
      sortOrder,
      page,
      limit,
    });

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error) {
    console.error("Store API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch stores",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const { name, category, address, coordinates, products, avgPrice } = body;

    if (!(name && category && address && coordinates && products)) {
      return NextResponse.json(
        {
          success: false,
          error:
            "Missing required fields: name, category, address, coordinates, products",
        },
        { status: 400 }
      );
    }

    if (
      typeof coordinates.lat !== "number" ||
      typeof coordinates.lng !== "number" ||
      coordinates.lat < -90 ||
      coordinates.lat > 90 ||
      coordinates.lng < -180 ||
      coordinates.lng > 180
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "Invalid coordinates",
        },
        { status: 400 }
      );
    }

    const newStore = await addCommunityStore({
      name,
      category,
      address,
      addressDetail: body.addressDetail,
      coordinates,
      phone: body.phone,
      website: body.website,
      operatingHours: body.operatingHours,
      products,
      avgPrice: avgPrice || 0,
      rating: 0,
      reviewCount: 0,
      imageUrl: body.imageUrl,
      thumbnailUrl: body.thumbnailUrl,
    });

    return NextResponse.json({
      success: true,
      data: newStore,
      message: "매장이 성공적으로 등록되었습니다. 검토 후 승인됩니다.",
    });
  } catch (error) {
    console.error("Store creation error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to create store",
      },
      { status: 500 }
    );
  }
}
