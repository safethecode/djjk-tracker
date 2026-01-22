'use client';

import { useEffect, useRef } from 'react';
import useSWR from 'swr';
import type { TrendsData, TrendPeriod } from '@/types';

const fetcher = async (url: string): Promise<TrendsData> => {
  const response = await fetch(url);
  const result = await response.json();
  if (!result.success) {
    throw new Error(result.error || 'Failed to fetch');
  }
  return result.data;
};

async function triggerMarketTick() {
  try {
    await fetch('/api/cron/market-tick', { method: 'POST' });
  } catch (e) {
    // 실패해도 무시
  }
}

export function useTrends(refreshInterval = 60000, period: TrendPeriod = '1M') {
  const lastTickRef = useRef<number>(0);

  const { data, error, isLoading, mutate } = useSWR<TrendsData>(
    `/api/trends?period=${period}`,
    fetcher,
    {
      refreshInterval,
      revalidateOnFocus: false,
      dedupingInterval: 5000,
    }
  );

  useEffect(() => {
    const now = Date.now();
    if (now - lastTickRef.current > 60000) {
      lastTickRef.current = now;
      triggerMarketTick();
    }

    const interval = setInterval(() => {
      lastTickRef.current = Date.now();
      triggerMarketTick().then(() => mutate());
    }, 60000);

    return () => clearInterval(interval);
  }, [mutate]);

  return {
    data: data ?? null,
    isLoading,
    error: error?.message ?? null,
    refetch: mutate,
  };
}
