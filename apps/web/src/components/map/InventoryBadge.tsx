"use client";

import type {
  ConfidenceLevel,
  Inventory,
  InventoryStatus,
} from "@/types/inventory";
import {
  CONFIDENCE_LABELS,
  getConfidenceLevel,
  INVENTORY_STATUS_BG_COLORS,
  INVENTORY_STATUS_COLORS,
  INVENTORY_STATUS_LABELS,
} from "@/types/inventory";

interface InventoryBadgeProps {
  status: InventoryStatus;
  size?: "sm" | "md" | "lg";
  showLabel?: boolean;
}

export function InventoryBadge({
  status,
  size = "md",
  showLabel = true,
}: InventoryBadgeProps) {
  const color = INVENTORY_STATUS_COLORS[status];
  const bgColor = INVENTORY_STATUS_BG_COLORS[status];
  const label = INVENTORY_STATUS_LABELS[status];

  const sizeClasses = {
    sm: "text-xs px-2 py-0.5",
    md: "text-sm px-3 py-1",
    lg: "text-base px-4 py-1.5",
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium ${sizeClasses[size]}`}
      style={{ backgroundColor: bgColor, color }}
    >
      <span
        className={`rounded-full ${size === "sm" ? "h-1.5 w-1.5" : "h-2 w-2"}`}
        style={{ backgroundColor: color }}
      />
      {showLabel && label}
    </span>
  );
}

interface InventoryDetailProps {
  inventory: Inventory;
  showConfidence?: boolean;
  showWaitTime?: boolean;
  showLastUpdated?: boolean;
}

export function InventoryDetail({
  inventory,
  showConfidence = true,
  showWaitTime = true,
  showLastUpdated = true,
}: InventoryDetailProps) {
  const confidenceLevel = getConfidenceLevel(inventory.confidence);
  const lastUpdatedText = getRelativeTime(inventory.lastReported);

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        <InventoryBadge status={inventory.status} />
        {showWaitTime && inventory.waitTime && (
          <span className="text-orange-600 text-sm">
            ⏱️ 약 {inventory.waitTime}분 대기
          </span>
        )}
      </div>
      {inventory.stockLevel !== undefined && (
        <div className="w-full">
          <div className="mb-1 flex justify-between text-gray-500 text-xs">
            <span>재고량</span>
            <span>{inventory.stockLevel}%</span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-gray-200">
            <div
              className="h-full rounded-full transition-all"
              style={{
                width: `${inventory.stockLevel}%`,
                backgroundColor: INVENTORY_STATUS_COLORS[inventory.status],
              }}
            />
          </div>
        </div>
      )}
      <div className="flex items-center gap-4 text-gray-500 text-xs">
        {showConfidence && (
          <span className={getConfidenceColor(confidenceLevel)}>
            {CONFIDENCE_LABELS[confidenceLevel]} ({inventory.confidence}%)
          </span>
        )}
        {showLastUpdated && <span>{lastUpdatedText} 업데이트</span>}
        {inventory.reportCount > 0 && (
          <span>제보 {inventory.reportCount}건</span>
        )}
      </div>
    </div>
  );
}

function getRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60_000);
  const hours = Math.floor(diff / 3_600_000);

  if (minutes < 1) {
    return "방금";
  }
  if (minutes < 60) {
    return `${minutes}분 전`;
  }
  if (hours < 24) {
    return `${hours}시간 전`;
  }
  return `${Math.floor(hours / 24)}일 전`;
}

function getConfidenceColor(level: ConfidenceLevel): string {
  switch (level) {
    case "high":
      return "text-green-600";
    case "medium":
      return "text-yellow-600";
    case "low":
      return "text-red-600";
  }
}

interface InventorySummaryProps {
  status: InventoryStatus;
  waitTime?: number;
}

export function InventorySummary({ status, waitTime }: InventorySummaryProps) {
  const color = INVENTORY_STATUS_COLORS[status];
  const label = INVENTORY_STATUS_LABELS[status];

  return (
    <div className="flex items-center gap-2">
      <span
        className="h-2 w-2 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="text-sm" style={{ color }}>
        {label}
      </span>
      {waitTime && (
        <span className="text-gray-400 text-xs">({waitTime}분)</span>
      )}
    </div>
  );
}
