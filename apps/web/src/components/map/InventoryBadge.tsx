'use client';

import type { InventoryStatus, Inventory, ConfidenceLevel } from '@/types/inventory';
import {
  INVENTORY_STATUS_LABELS,
  INVENTORY_STATUS_COLORS,
  INVENTORY_STATUS_BG_COLORS,
  CONFIDENCE_LABELS,
  getConfidenceLevel,
} from '@/types/inventory';

interface InventoryBadgeProps {
  status: InventoryStatus;
  size?: 'sm' | 'md' | 'lg';
  showLabel?: boolean;
}

export function InventoryBadge({
  status,
  size = 'md',
  showLabel = true,
}: InventoryBadgeProps) {
  const color = INVENTORY_STATUS_COLORS[status];
  const bgColor = INVENTORY_STATUS_BG_COLORS[status];
  const label = INVENTORY_STATUS_LABELS[status];

  const sizeClasses = {
    sm: 'text-xs px-2 py-0.5',
    md: 'text-sm px-3 py-1',
    lg: 'text-base px-4 py-1.5',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full font-medium ${sizeClasses[size]}`}
      style={{ backgroundColor: bgColor, color }}
    >
      <span
        className={`rounded-full ${size === 'sm' ? 'w-1.5 h-1.5' : 'w-2 h-2'}`}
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
          <span className="text-sm text-orange-600">
            ⏱️ 약 {inventory.waitTime}분 대기
          </span>
        )}
      </div>
      {inventory.stockLevel !== undefined && (
        <div className="w-full">
          <div className="flex justify-between text-xs text-gray-500 mb-1">
            <span>재고량</span>
            <span>{inventory.stockLevel}%</span>
          </div>
          <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden">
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
      <div className="flex items-center gap-4 text-xs text-gray-500">
        {showConfidence && (
          <span className={getConfidenceColor(confidenceLevel)}>
            {CONFIDENCE_LABELS[confidenceLevel]} ({inventory.confidence}%)
          </span>
        )}
        {showLastUpdated && (
          <span>{lastUpdatedText} 업데이트</span>
        )}
        {inventory.reportCount > 0 && (
          <span>제보 {inventory.reportCount}건</span>
        )}
      </div>
    </div>
  );
}

function getRelativeTime(timestamp: number): string {
  const diff = Date.now() - timestamp;
  const minutes = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);

  if (minutes < 1) return '방금';
  if (minutes < 60) return `${minutes}분 전`;
  if (hours < 24) return `${hours}시간 전`;
  return `${Math.floor(hours / 24)}일 전`;
}

function getConfidenceColor(level: ConfidenceLevel): string {
  switch (level) {
    case 'high':
      return 'text-green-600';
    case 'medium':
      return 'text-yellow-600';
    case 'low':
      return 'text-red-600';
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
        className="w-2 h-2 rounded-full"
        style={{ backgroundColor: color }}
      />
      <span className="text-sm" style={{ color }}>
        {label}
      </span>
      {waitTime && (
        <span className="text-xs text-gray-400">
          ({waitTime}분)
        </span>
      )}
    </div>
  );
}
