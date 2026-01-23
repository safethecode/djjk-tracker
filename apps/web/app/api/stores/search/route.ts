import { type NextRequest, NextResponse } from "next/server";
import {
  isKakaoApiAvailable,
  kakaoPlaceToStore,
  searchPlacesByKeyword,
} from "@/lib/external/kakao-map";
import { searchStores } from "@/lib/stores";
import type { StoreCategory, StoreSearchOptions } from "@/types/store";

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);

    const query = searchParams.get("q") || searchParams.get("query") || "";
    const category = searchParams.get("category") as StoreCategory | undefined;
    const subCategory = searchParams.get("subCategory") || undefined;
    const sortBy =
      (searchParams.get("sortBy") as StoreSearchOptions["sortBy"]) || "rating";
    const sortOrder =
      (searchParams.get("sortOrder") as "asc" | "desc") || "desc";
    const page = Number.parseInt(searchParams.get("page") || "1", 10);
    const limit = Number.parseInt(searchParams.get("limit") || "20", 10);
    const includeKakao = searchParams.get("includeKakao") === "true";

    const lat = searchParams.get("lat")
      ? Number.parseFloat(searchParams.get("lat")!)
      : undefined;
    const lng = searchParams.get("lng")
      ? Number.parseFloat(searchParams.get("lng")!)
      : undefined;
    const radius = searchParams.get("radius")
      ? Number.parseInt(searchParams.get("radius")!, 10)
      : undefined;

    const result = await searchStores({
      query,
      category,
      subCategory,
      sortBy,
      sortOrder,
      page,
      limit,
    });

    let kakaoResults: ReturnType<typeof kakaoPlaceToStore>[] = [];
    if (includeKakao && query && isKakaoApiAvailable()) {
      try {
        const kakaoResponse = await searchPlacesByKeyword(query, {
          x: lng,
          y: lat,
          radius,
          size: 15,
        });

        kakaoResults = kakaoResponse.documents.map(kakaoPlaceToStore);
      } catch (error) {
        console.warn("Kakao search failed:", error);
      }
    }

    const seenIds = new Set(result.stores.map((s) => s.id));
    const uniqueKakaoResults = kakaoResults.filter(
      (s) => s.id && !seenIds.has(s.id)
    );

    return NextResponse.json({
      success: true,
      data: {
        ...result,
        kakaoResults:
          uniqueKakaoResults.length > 0 ? uniqueKakaoResults : undefined,
        searchOptions: {
          query,
          category,
          sortBy,
          sortOrder,
          page,
          limit,
        },
      },
    });
  } catch (error) {
    console.error("Store search API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to search stores",
      },
      { status: 500 }
    );
  }
}
