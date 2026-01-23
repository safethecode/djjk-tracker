"use client";

import type { InventoryStatus, StoreWithInventory } from "@/types/inventory";
import {
  INVENTORY_STATUS_BG_COLORS,
  INVENTORY_STATUS_COLORS,
  INVENTORY_STATUS_LABELS,
} from "@/types/inventory";
import type { StoreSummary } from "@/types/store";
import { STORE_CATEGORY_ICONS, STORE_CATEGORY_LABELS } from "@/types/store";

interface StoreCardProps {
  store: StoreSummary | StoreWithInventory;
  showInventory?: boolean;
  onClick?: () => void;
  compact?: boolean;
}

export function StoreCard({
  store,
  showInventory = false,
  onClick,
  compact = false,
}: StoreCardProps) {
  const isWithInventory = "inventory" in store;
  const name = isWithInventory ? store.storeName : store.name;
  const _id = isWithInventory ? store.storeId : store.id;
  const category = store.category;
  const address = store.address;
  const distance = store.distance;
  const inventory = isWithInventory ? store.inventory : null;

  const rating = !isWithInventory && "rating" in store ? store.rating : null;
  const avgPrice =
    !isWithInventory && "avgPrice" in store ? store.avgPrice : null;
  const verified =
    !isWithInventory && "verified" in store ? store.verified : false;

  const categoryIcon =
    STORE_CATEGORY_ICONS[category as keyof typeof STORE_CATEGORY_ICONS] || "📍";
  const categoryLabel =
    STORE_CATEGORY_LABELS[category as keyof typeof STORE_CATEGORY_LABELS] ||
    category;

  const inventoryStatus = inventory?.status || "unknown";
  const statusColor =
    INVENTORY_STATUS_COLORS[inventoryStatus as InventoryStatus];
  const statusBgColor =
    INVENTORY_STATUS_BG_COLORS[inventoryStatus as InventoryStatus];
  const statusLabel =
    INVENTORY_STATUS_LABELS[inventoryStatus as InventoryStatus];

  if (compact) {
    return (
      <div
        className={`flex cursor-pointer items-center gap-3 rounded-lg border border-gray-200 p-3 transition-colors hover:border-blue-300 hover:bg-blue-50 ${
          showInventory && inventory ? "border-l-4" : ""
        }`}
        onClick={onClick}
        style={
          showInventory && inventory
            ? { borderLeftColor: statusColor }
            : undefined
        }
      >
        <span className="text-2xl">{categoryIcon}</span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h4 className="truncate font-medium text-gray-900">{name}</h4>
            {verified && <span className="text-blue-500 text-xs">✓</span>}
          </div>
          <p className="truncate text-gray-500 text-sm">{address}</p>
        </div>
        {distance !== undefined && (
          <span className="whitespace-nowrap text-gray-400 text-sm">
            {distance >= 1000
              ? `${(distance / 1000).toFixed(1)}km`
              : `${distance}m`}
          </span>
        )}
        {showInventory && inventory && (
          <span
            className="rounded-full px-2 py-1 font-medium text-xs"
            style={{ backgroundColor: statusBgColor, color: statusColor }}
          >
            {statusLabel}
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className="cursor-pointer rounded-xl border border-gray-200 bg-white p-4 transition-shadow hover:shadow-md"
      onClick={onClick}
    >
      <div className="mb-3 flex items-start justify-between">
        <div className="flex items-center gap-2">
          <span className="text-2xl">{categoryIcon}</span>
          <div>
            <div className="flex items-center gap-1">
              <h3 className="font-semibold text-gray-900">{name}</h3>
              {verified && (
                <span className="text-blue-500 text-xs" title="인증된 매장">
                  ✓
                </span>
              )}
            </div>
            <span className="text-gray-500 text-xs">{categoryLabel}</span>
          </div>
        </div>
        {showInventory && inventory && (
          <span
            className="rounded-full px-3 py-1 font-medium text-xs"
            style={{ backgroundColor: statusBgColor, color: statusColor }}
          >
            {statusLabel}
          </span>
        )}
      </div>
      <p className="mb-3 text-gray-600 text-sm">{address}</p>
      <div className="flex items-center gap-4 text-sm">
        {distance !== undefined && (
          <span className="text-gray-500">
            📍{" "}
            {distance >= 1000
              ? `${(distance / 1000).toFixed(1)}km`
              : `${distance}m`}
          </span>
        )}
        {rating !== null && (
          <span className="text-yellow-600">⭐ {rating.toFixed(1)}</span>
        )}
        {avgPrice !== null && avgPrice > 0 && (
          <span className="text-gray-500">
            💰 {avgPrice.toLocaleString()}원
          </span>
        )}
        {inventory?.waitTime && (
          <span className="text-orange-500">⏱️ {inventory.waitTime}분 대기</span>
        )}
        {inventory?.confidence && (
          <span className="text-gray-400 text-xs">
            신뢰도 {inventory.confidence}%
          </span>
        )}
      </div>
    </div>
  );
}

interface StoreListProps {
  stores: (StoreSummary | StoreWithInventory)[];
  showInventory?: boolean;
  onStoreClick?: (store: StoreSummary | StoreWithInventory) => void;
  compact?: boolean;
  emptyMessage?: string;
}

export function StoreList({
  stores,
  showInventory = false,
  onStoreClick,
  compact = false,
  emptyMessage = "매장이 없습니다",
}: StoreListProps) {
  if (stores.length === 0) {
    return (
      <div className="py-8 text-center text-gray-500">
        <p>{emptyMessage}</p>
      </div>
    );
  }

  return (
    <div className={`space-y-${compact ? "2" : "3"}`}>
      {stores.map((store) => {
        const key = "storeId" in store ? store.storeId : store.id;
        return (
          <StoreCard
            compact={compact}
            key={key}
            onClick={() => onStoreClick?.(store)}
            showInventory={showInventory}
            store={store}
          />
        );
      })}
    </div>
  );
}
