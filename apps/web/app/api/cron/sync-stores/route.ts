import { type NextRequest, NextResponse } from "next/server";
import { cache } from "@/lib/cache";
import {
  isKakaoApiAvailable,
  kakaoPlaceToStore,
  searchDujjonkuStores,
} from "@/lib/external/kakao-map";
import {
  getBloodDonationStores,
  isPublicDataApiAvailable,
} from "@/lib/external/public-data";
import { addCommunityStore, getAllStores } from "@/lib/stores";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

function verifyCronSecret(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  if (process.env.NODE_ENV === "development") {
    return true;
  }

  return false;
}

export async function GET(request: NextRequest) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const startTime = Date.now();
  const results = {
    kakao: { searched: 0, added: 0, errors: [] as string[] },
    publicData: { searched: 0, added: 0, errors: [] as string[] },
  };

  try {
    const existingStores = await getAllStores();
    const existingIds = new Set(
      existingStores.map((s) => s.externalId).filter(Boolean)
    );

    if (isKakaoApiAvailable()) {
      try {
        const cities = [
          { lat: 37.5665, lng: 126.978 },
          { lat: 35.1796, lng: 129.0756 },
          { lat: 35.8714, lng: 128.6014 },
          { lat: 37.4563, lng: 126.7052 },
          { lat: 35.1595, lng: 126.8526 },
          { lat: 36.3504, lng: 127.3845 },
        ];

        for (const city of cities) {
          const places = await searchDujjonkuStores({
            x: city.lng,
            y: city.lat,
            radius: 20_000,
          });

          results.kakao.searched += places.length;

          for (const place of places) {
            if (existingIds.has(place.id)) {
              continue;
            }

            const storeData = kakaoPlaceToStore(place);
            if (storeData.name && storeData.address && storeData.coordinates) {
              try {
                await addCommunityStore({
                  name: storeData.name,
                  category: storeData.category || "cafe",
                  address: storeData.address,
                  coordinates: storeData.coordinates,
                  phone: storeData.phone,
                  products: storeData.products || ["두쫀쿠"],
                  avgPrice: storeData.avgPrice || 8000,
                  rating: 0,
                  reviewCount: 0,
                });
                results.kakao.added++;
                existingIds.add(place.id);
              } catch (_err) {
                results.kakao.errors.push(`Failed to add ${place.place_name}`);
              }
            }
          }
        }
      } catch (error) {
        results.kakao.errors.push(
          error instanceof Error ? error.message : "Unknown error"
        );
      }
    }

    if (isPublicDataApiAvailable()) {
      try {
        const bloodDonationStores = await getBloodDonationStores();
        results.publicData.searched = bloodDonationStores.length;

        for (const store of bloodDonationStores) {
          const existingBlood = existingStores.find(
            (s) => s.category === "blood_donation" && s.name === store.name
          );

          if (!existingBlood) {
            try {
              await addCommunityStore({
                name: store.name,
                category: "blood_donation",
                address: store.address,
                coordinates: store.coordinates,
                phone: store.phone,
                operatingHours: store.operatingHours,
                products: store.products,
                avgPrice: 0,
                rating: store.rating,
                reviewCount: 0,
              });
              results.publicData.added++;
            } catch (_err) {
              results.publicData.errors.push(`Failed to add ${store.name}`);
            }
          }
        }
      } catch (error) {
        results.publicData.errors.push(
          error instanceof Error ? error.message : "Unknown error"
        );
      }
    }

    cache.invalidate("stores:");

    const duration = Date.now() - startTime;

    return NextResponse.json({
      success: true,
      data: {
        results,
        totalAdded: results.kakao.added + results.publicData.added,
        duration: `${duration}ms`,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Store sync cron error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Sync failed",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
