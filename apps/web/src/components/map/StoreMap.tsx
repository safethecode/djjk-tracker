"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { StoreWithInventory } from "@/types/inventory";
import { INVENTORY_STATUS_COLORS } from "@/types/inventory";
import type { StoreSummary } from "@/types/store";
import { STORE_CATEGORY_ICONS } from "@/types/store";

declare global {
  interface Window {
    kakao: {
      maps: {
        load: (callback: () => void) => void;
        Map: new (container: HTMLElement, options: KakaoMapOptions) => KakaoMap;
        LatLng: new (lat: number, lng: number) => KakaoLatLng;
        Marker: new (options: KakaoMarkerOptions) => KakaoMarker;
        InfoWindow: new (options: KakaoInfoWindowOptions) => KakaoInfoWindow;
        CustomOverlay: new (
          options: KakaoCustomOverlayOptions
        ) => KakaoCustomOverlay;
        MarkerClusterer: new (
          options: KakaoClustererOptions
        ) => KakaoMarkerClusterer;
        event: {
          addListener: (
            target: unknown,
            type: string,
            handler: () => void
          ) => void;
        };
      };
    };
  }
}

interface KakaoMapOptions {
  center: KakaoLatLng;
  level: number;
}

interface KakaoLatLng {
  getLat: () => number;
  getLng: () => number;
}

interface KakaoMap {
  setCenter: (latlng: KakaoLatLng) => void;
  getCenter: () => KakaoLatLng;
  setLevel: (level: number) => void;
  getLevel: () => number;
  panTo: (latlng: KakaoLatLng) => void;
}

interface KakaoMarkerOptions {
  position: KakaoLatLng;
  map?: KakaoMap;
}

interface KakaoMarker {
  setMap: (map: KakaoMap | null) => void;
  getPosition: () => KakaoLatLng;
}

interface KakaoInfoWindowOptions {
  content: string;
  removable?: boolean;
}

interface KakaoInfoWindow {
  open: (map: KakaoMap, marker: KakaoMarker) => void;
  close: () => void;
}

interface KakaoCustomOverlayOptions {
  position: KakaoLatLng;
  content: string | HTMLElement;
  map?: KakaoMap;
  yAnchor?: number;
}

interface KakaoCustomOverlay {
  setMap: (map: KakaoMap | null) => void;
}

interface KakaoClustererOptions {
  map: KakaoMap;
  averageCenter: boolean;
  minLevel: number;
  markers?: KakaoMarker[];
}

interface KakaoMarkerClusterer {
  addMarker: (marker: KakaoMarker) => void;
  addMarkers: (markers: KakaoMarker[]) => void;
  clear: () => void;
}

interface StoreMapProps {
  stores: (StoreSummary | StoreWithInventory)[];
  center?: { lat: number; lng: number };
  level?: number;
  onStoreSelect?: (store: StoreSummary | StoreWithInventory) => void;
  showInventory?: boolean;
  className?: string;
}

export function StoreMap({
  stores,
  center = { lat: 37.5665, lng: 126.978 },
  level = 5,
  onStoreSelect,
  showInventory = false,
  className = "",
}: StoreMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<KakaoMap | null>(null);
  const markersRef = useRef<KakaoMarker[]>([]);
  const overlaysRef = useRef<KakaoCustomOverlay[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [_selectedStore, setSelectedStore] = useState<string | null>(null);

  useEffect(() => {
    const kakaoApiKey = process.env.NEXT_PUBLIC_KAKAO_JS_KEY;

    if (!kakaoApiKey) {
      console.warn("Kakao JavaScript API key not found");
      return;
    }

    if (window.kakao?.maps) {
      window.kakao.maps.load(() => setIsLoaded(true));
      return;
    }

    const script = document.createElement("script");
    script.src = `//dapi.kakao.com/v2/maps/sdk.js?appkey=${kakaoApiKey}&autoload=false&libraries=clusterer`;
    script.async = true;
    script.onload = () => {
      window.kakao.maps.load(() => setIsLoaded(true));
    };
    document.head.appendChild(script);

    return () => {};
  }, []);

  useEffect(() => {
    if (!(isLoaded && mapContainerRef.current)) {
      return;
    }

    const { kakao } = window;
    const mapCenter = new kakao.maps.LatLng(center.lat, center.lng);

    const map = new kakao.maps.Map(mapContainerRef.current, {
      center: mapCenter,
      level,
    });

    mapRef.current = map;
  }, [isLoaded, center.lat, center.lng, level]);

  useEffect(() => {
    if (!(isLoaded && mapRef.current)) {
      return;
    }

    const { kakao } = window;
    const map = mapRef.current;

    markersRef.current.forEach((marker) => marker.setMap(null));
    overlaysRef.current.forEach((overlay) => overlay.setMap(null));
    markersRef.current = [];
    overlaysRef.current = [];

    stores.forEach((store) => {
      const isStoreWithInventory = "storeId" in store;
      const coords = store.coordinates;
      const storeName = isStoreWithInventory
        ? (store as StoreWithInventory).storeName
        : (store as StoreSummary).name;
      const storeId = isStoreWithInventory
        ? (store as StoreWithInventory).storeId
        : (store as StoreSummary).id;
      const category = store.category;

      const position = new kakao.maps.LatLng(coords.lat, coords.lng);

      const marker = new kakao.maps.Marker({
        position,
        map,
      });

      let statusColor = "#6b7280";
      if (showInventory && "inventory" in store && store.inventory) {
        statusColor =
          INVENTORY_STATUS_COLORS[store.inventory.status] || statusColor;
      }

      const overlayContent = `
        <div style="
          padding: 4px 8px;
          background: ${statusColor};
          color: white;
          border-radius: 4px;
          font-size: 11px;
          font-weight: 500;
          white-space: nowrap;
          box-shadow: 0 2px 4px rgba(0,0,0,0.2);
        ">
          ${STORE_CATEGORY_ICONS[category as keyof typeof STORE_CATEGORY_ICONS] || "📍"} ${storeName}
        </div>
      `;

      const overlay = new kakao.maps.CustomOverlay({
        position,
        content: overlayContent,
        yAnchor: 2.5,
      });

      kakao.maps.event.addListener(marker, "click", () => {
        setSelectedStore(storeId);
        overlay.setMap(map);

        if (onStoreSelect) {
          onStoreSelect(store);
        }
      });

      kakao.maps.event.addListener(map, "click", () => {
        overlay.setMap(null);
        setSelectedStore(null);
      });

      markersRef.current.push(marker);
      overlaysRef.current.push(overlay);
    });
  }, [isLoaded, stores, showInventory, onStoreSelect]);

  useEffect(() => {
    if (mapRef.current && isLoaded) {
      const { kakao } = window;
      mapRef.current.panTo(new kakao.maps.LatLng(center.lat, center.lng));
    }
  }, [center.lat, center.lng, isLoaded]);

  if (!process.env.NEXT_PUBLIC_KAKAO_JS_KEY) {
    return (
      <div
        className={`flex items-center justify-center rounded-lg bg-gray-100 ${className}`}
      >
        <div className="p-8 text-center">
          <p className="mb-2 text-gray-500">지도를 표시할 수 없습니다</p>
          <p className="text-gray-400 text-sm">
            카카오맵 API 키가 설정되지 않았습니다
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className={`relative ${className}`}>
      <div
        className="h-full w-full rounded-lg"
        ref={mapContainerRef}
        style={{ minHeight: "400px" }}
      />
      {!isLoaded && (
        <div className="absolute inset-0 flex items-center justify-center rounded-lg bg-[var(--card-bg)]">
          <Loader2
            className="animate-spin text-[var(--text-tertiary)]"
            size={32}
          />
        </div>
      )}
    </div>
  );
}
