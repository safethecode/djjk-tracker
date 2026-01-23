import type { Store, StoreCategory } from "@/types/store";
import { CACHE_TTL, cacheKey, withCache } from "../cache";

const DATA_GO_KR_API_KEY = process.env.DATA_GO_KR_API_KEY;

export interface BloodDonationCenter {
  센터명: string;
  운영구분: string;
  소재지도로명주소: string;
  소재지지번주소: string;
  전화번호: string;
  위도?: string;
  경도?: string;
}

export interface PublicDataResponse<T> {
  currentCount: number;
  data: T[];
  matchCount: number;
  page: number;
  perPage: number;
  totalCount: number;
}

export function isPublicDataApiAvailable(): boolean {
  return !!DATA_GO_KR_API_KEY;
}

export async function fetchBloodDonationCenters(): Promise<
  BloodDonationCenter[]
> {
  if (!DATA_GO_KR_API_KEY) {
    console.warn("data.go.kr API key not found, using fallback data");
    return getBloodDonationCentersFallback();
  }

  const cacheKeyStr = cacheKey.scraping(
    "public_data",
    "blood_donation_centers"
  );

  return withCache(
    cacheKeyStr,
    async () => {
      try {
        const params = new URLSearchParams({
          serviceKey: DATA_GO_KR_API_KEY,
          page: "1",
          perPage: "200",
        });

        const response = await fetch(
          `https://api.odcloud.kr/api/15050729/v1/uddi:2d9b2bcc-e7f0-4733-9b06-f36199d30f6a?${params}`,
          {
            headers: {
              "Content-Type": "application/json",
            },
            cache: "no-store",
          }
        );

        if (!response.ok) {
          console.error("Public data API error:", response.status);
          return getBloodDonationCentersFallback();
        }

        const data: PublicDataResponse<BloodDonationCenter> =
          await response.json();
        return data.data || [];
      } catch (error) {
        console.error("Error fetching blood donation centers:", error);
        return getBloodDonationCentersFallback();
      }
    },
    CACHE_TTL.STORES
  );
}

export function bloodDonationCenterToStore(center: BloodDonationCenter): Store {
  const lat = center.위도 ? Number.parseFloat(center.위도) : 37.5665;
  const lng = center.경도 ? Number.parseFloat(center.경도) : 126.978;

  return {
    id: `blood_${center.센터명.replace(/\s+/g, "_").toLowerCase()}`,
    name: center.센터명,
    category: "blood_donation" as StoreCategory,
    address: center.소재지도로명주소 || center.소재지지번주소,
    coordinates: { lat, lng },
    phone: center.전화번호,
    operatingHours: {
      weekday: { open: "09:30", close: "18:00" },
      weekend: { open: "09:30", close: "16:00" },
      note: "헌혈자에게 두쫀쿠 제공",
    },
    products: ["헌혈 기념품 두쫀쿠"],
    avgPrice: 0,
    rating: 4.3,
    reviewCount: 0,
    verified: true,
    source: "public_data",
    createdAt: Date.now(),
    updatedAt: Date.now(),
  };
}

export async function getBloodDonationStores(): Promise<Store[]> {
  const centers = await fetchBloodDonationCenters();
  return centers.map(bloodDonationCenterToStore);
}

function getBloodDonationCentersFallback(): BloodDonationCenter[] {
  return [
    {
      센터명: "헌혈의집 강남센터",
      운영구분: "헌혈의집",
      소재지도로명주소: "서울특별시 강남구 테헤란로 152",
      소재지지번주소: "서울특별시 강남구 역삼동 735-8",
      전화번호: "1600-3705",
      위도: "37.5004",
      경도: "127.0367",
    },
    {
      센터명: "헌혈의집 종로센터",
      운영구분: "헌혈의집",
      소재지도로명주소: "서울특별시 종로구 종로 33",
      소재지지번주소: "서울특별시 종로구 청진동 149",
      전화번호: "1600-3705",
      위도: "37.5700",
      경도: "126.9828",
    },
    {
      센터명: "헌혈의집 홍대센터",
      운영구분: "헌혈의집",
      소재지도로명주소: "서울특별시 마포구 양화로 160",
      소재지지번주소: "서울특별시 마포구 동교동 165-8",
      전화번호: "1600-3705",
      위도: "37.5571",
      경도: "126.9245",
    },
    {
      센터명: "헌혈의집 신촌센터",
      운영구분: "헌혈의집",
      소재지도로명주소: "서울특별시 서대문구 신촌로 107",
      소재지지번주소: "서울특별시 서대문구 창천동 30-2",
      전화번호: "1600-3705",
      위도: "37.5563",
      경도: "126.9388",
    },
    {
      센터명: "헌혈의집 서면센터",
      운영구분: "헌혈의집",
      소재지도로명주소: "부산광역시 부산진구 서면로 29",
      소재지지번주소: "부산광역시 부산진구 부전동 168-3",
      전화번호: "1600-3705",
      위도: "35.1576",
      경도: "129.0596",
    },
    {
      센터명: "헌혈의집 대구센터",
      운영구분: "헌혈의집",
      소재지도로명주소: "대구광역시 중구 동성로2길 47",
      소재지지번주소: "대구광역시 중구 동성로2가 97",
      전화번호: "1600-3705",
      위도: "35.8678",
      경도: "128.5964",
    },
    {
      센터명: "헌혈의집 광주센터",
      운영구분: "헌혈의집",
      소재지도로명주소: "광주광역시 동구 금남로 224",
      소재지지번주소: "광주광역시 동구 금남로3가 9-22",
      전화번호: "1600-3705",
      위도: "35.1467",
      경도: "126.9183",
    },
    {
      센터명: "헌혈의집 대전센터",
      운영구분: "헌혈의집",
      소재지도로명주소: "대전광역시 중구 중앙로 121",
      소재지지번주소: "대전광역시 중구 은행동 145-3",
      전화번호: "1600-3705",
      위도: "36.3273",
      경도: "127.4273",
    },
    {
      센터명: "헌혈의집 인천센터",
      운영구분: "헌혈의집",
      소재지도로명주소: "인천광역시 남동구 구월남로 118",
      소재지지번주소: "인천광역시 남동구 구월동 1452",
      전화번호: "1600-3705",
      위도: "37.4482",
      경도: "126.7052",
    },
    {
      센터명: "헌혈의집 수원센터",
      운영구분: "헌혈의집",
      소재지도로명주소: "경기도 수원시 팔달구 정조로 801",
      소재지지번주소: "경기도 수원시 팔달구 인계동 1117-5",
      전화번호: "1600-3705",
      위도: "37.2650",
      경도: "127.0336",
    },
  ];
}

export async function fetchConvenienceStoreData(): Promise<unknown[]> {
  return [];
}

export async function fetchMartData(): Promise<unknown[]> {
  return [];
}

export async function fetchDepartmentStoreData(): Promise<unknown[]> {
  return [];
}
