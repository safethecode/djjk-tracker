"use client";

import { useCallback, useEffect, useState } from "react";
import type { Inventory, InventoryStatus, Report } from "@/types/inventory";

interface UseInventoryOptions {
  storeId: string;
  refreshInterval?: number;
}

interface InventoryState {
  inventory: Inventory | null;
  loading: boolean;
  error: string | null;
  lastUpdated: number | null;
}

export function useInventory(options: UseInventoryOptions) {
  const { storeId, refreshInterval = 30_000 } = options;

  const [state, setState] = useState<InventoryState>({
    inventory: null,
    loading: true,
    error: null,
    lastUpdated: null,
  });

  const fetchInventory = useCallback(async () => {
    if (!storeId) {
      return;
    }

    setState((prev) => ({ ...prev, loading: true, error: null }));

    try {
      const response = await fetch(`/api/inventory?storeId=${storeId}`);
      const data = await response.json();

      if (!data.success) {
        throw new Error(data.error || "Failed to fetch inventory");
      }

      setState({
        inventory: data.data,
        loading: false,
        error: null,
        lastUpdated: Date.now(),
      });
    } catch (error) {
      setState((prev) => ({
        ...prev,
        loading: false,
        error: error instanceof Error ? error.message : "Unknown error",
      }));
    }
  }, [storeId]);

  useEffect(() => {
    fetchInventory();

    if (refreshInterval > 0) {
      const interval = setInterval(fetchInventory, refreshInterval);
      return () => clearInterval(interval);
    }
  }, [fetchInventory, refreshInterval]);

  return {
    ...state,
    refresh: fetchInventory,
  };
}

interface UseReportOptions {
  storeId: string;
}

export function useReport(options: UseReportOptions) {
  const { storeId } = options;

  const [reports, setReports] = useState<Report[]>([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchReports = useCallback(async () => {
    if (!storeId) {
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`/api/inventory/report?storeId=${storeId}`);
      const data = await response.json();

      if (data.success) {
        setReports(data.data.reports);
      }
    } catch (err) {
      console.error("Failed to fetch reports:", err);
    } finally {
      setLoading(false);
    }
  }, [storeId]);

  const submitReport = useCallback(
    async (
      type: "inventory" | "wait_time",
      data: { status?: InventoryStatus; waitTime?: number; comment?: string }
    ) => {
      if (!storeId) {
        return null;
      }

      setSubmitting(true);
      setError(null);

      try {
        const response = await fetch("/api/inventory/report", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            storeId,
            type,
            data,
          }),
        });

        const result = await response.json();

        if (!result.success) {
          throw new Error(result.error);
        }

        await fetchReports();

        return result.data;
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to submit report"
        );
        return null;
      } finally {
        setSubmitting(false);
      }
    },
    [storeId, fetchReports]
  );

  const voteReport = useCallback(
    async (reportId: string, voteType: "up" | "down") => {
      try {
        const response = await fetch("/api/inventory/report", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ reportId, voteType }),
        });

        const result = await response.json();

        if (result.success) {
          setReports((prev) =>
            prev.map((r) => (r.id === reportId ? result.data : r))
          );
        }

        return result.success;
      } catch (err) {
        console.error("Vote failed:", err);
        return false;
      }
    },
    []
  );

  useEffect(() => {
    fetchReports();
  }, [fetchReports]);

  return {
    reports,
    loading,
    submitting,
    error,
    fetchReports,
    submitReport,
    voteReport,
  };
}
