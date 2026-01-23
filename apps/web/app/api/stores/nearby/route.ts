import { type NextRequest, NextResponse } from "next/server";
import {
  findNearbyStores as findNearbyFromKakao,
  isKakaoApiAvailable,
} from "@/lib/external/kakao-map";
import { getNearbyStores } from "@/lib/stores";
import type { NearbySearchOptions, StoreCategory } from "@/types/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const lat = Number.parseFloat(searchParams.get("lat") || "");
    const lng = Number.parseFloat(searchParams.get("lng") || "");

    if (Number.isNaN(lat) || Number.isNaN(lng)) {
      return NextResponse.json(
        {
          success: false,
          error: "Missing or invalid coordinates (lat, lng required)",
        },
        { status: 400 }
      );
    }

    if (lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return NextResponse.json(
        {
          success: false,
          error: "Coordinates out of range",
        },
        { status: 400 }
      );
    }

    const radius = Number.parseInt(searchParams.get("radius") || "5000", 10);
    const category = searchParams.get("category") as StoreCategory | undefined;
    const limit = Number.parseInt(searchParams.get("limit") || "20", 10);
    const sortBy =
      (searchParams.get("sortBy") as NearbySearchOptions["sortBy"]) ||
      "distance";
    const includeKakao = searchParams.get("includeKakao") === "true";

    const nearbyStores = await getNearbyStores({
      lat,
      lng,
      radius: Math.min(radius, 20_000),
      category,
      limit,
      sortBy,
    });

    let kakaoStores: Array<{ name: string; distance?: number }> = [];
    if (includeKakao && isKakaoApiAvailable()) {
      try {
        const kakaoResults = await findNearbyFromKakao(lat, lng, radius);
        kakaoStores = kakaoResults
          .filter(
            (store): store is typeof store & { name: string } => !!store.name
          )
          .map((store) => ({
            name: store.name,
            distance: store.coordinates
              ? Math.round(
                  Math.sqrt(
                    ((store.coordinates.lat - lat) * 111_000) ** 2 +
                      ((store.coordinates.lng - lng) *
                        111_000 *
                        Math.cos(lat * (Math.PI / 180))) **
                        2
                  )
                )
              : undefined,
          }));
      } catch (error) {
        console.warn("Kakao API nearby search failed:", error);
      }
    }

    return NextResponse.json({
      success: true,
      data: {
        stores: nearbyStores,
        total: nearbyStores.length,
        center: { lat, lng },
        radius,
        kakaoResults: kakaoStores.length > 0 ? kakaoStores : undefined,
      },
    });
  } catch (error) {
    console.error("Nearby stores API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch nearby stores",
      },
      { status: 500 }
    );
  }
}
