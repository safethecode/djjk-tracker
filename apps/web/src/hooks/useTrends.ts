'use client';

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

export function useTrends(refreshInterval = 60000, period: TrendPeriod = '1M') {
  const { data, error, isLoading, mutate } = useSWR<TrendsData>(
    `/api/trends?period=${period}`,
    fetcher,
    {
      refreshInterval,
      revalidateOnFocus: false,
      dedupingInterval: 5000,
    }
  );

  return {
    data: data ?? null,
    isLoading,
    error: error?.message ?? null,
    refetch: mutate,
  };
}
