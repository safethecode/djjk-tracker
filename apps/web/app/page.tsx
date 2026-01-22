'use client';

import { useState, useMemo } from 'react';
import { TrendingUp, TrendingDown, AlertTriangle, ChevronRight, RefreshCw, Target, Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { IndexChart } from '@/components/charts/IndexChart';
import { FOMOGauge } from '@/components/charts/FOMOGauge';
import { StockCard } from '@/components/stocks/StockCard';
import { NewsCard } from '@/components/common/NewsCard';
import { FOMO_LEVEL_DESCRIPTIONS } from '@/lib/constants';
import { useTrends } from '@/hooks/useTrends';
import Link from 'next/link';

export default function Home() {
  const [chartPeriod, setChartPeriod] = useState<'15M' | '1H' | '4H' | '1D' | '1W' | '1M'>('1M');
  const { data: trendsData, isLoading, refetch } = useTrends(60000, chartPeriod);
  const { user, isLoggedIn, updateCoins } = useAuth();
  const [prediction, setPrediction] = useState<'up' | 'down' | null>(null);
  const [hasPredicted, setHasPredicted] = useState(false);

  const indexData = trendsData?.index;
  const metrics = trendsData?.metrics;

  const isPositive = (indexData?.changePercent ?? 0) >= 0;

  const topStocks = useMemo(() => {
    if (!trendsData?.stocks) return [];
    return [...trendsData.stocks]
      .sort((a, b) => b.changePercent - a.changePercent)
      .slice(0, 5);
  }, [trendsData?.stocks]);

  const fomoValue = useMemo(() => {
    if (!metrics) return 50;
    const soldOutFactor = metrics.soldOutRate * 0.4;
    const waitFactor = Math.min(metrics.waitTime / 60, 1) * 30;
    const celebFactor = Math.min(metrics.celebMentions / 30, 1) * 30;
    return Math.min(100, soldOutFactor + waitFactor + celebFactor);
  }, [metrics]);

  const fomoLevel = useMemo(() => {
    if (fomoValue < 25) return 'extreme_fear';
    if (fomoValue < 45) return 'fear';
    if (fomoValue < 55) return 'neutral';
    if (fomoValue < 75) return 'greed';
    return 'extreme_greed';
  }, [fomoValue]);

  const fomoInfo = FOMO_LEVEL_DESCRIPTIONS[fomoLevel] || { label: '중립', description: '관망세 지속' };

  const fomoFactors = useMemo(() => {
    if (!metrics) return [];
    return [
      { name: '인스타 게시물', value: metrics.instaHashtagCount, trend: 'up' as const },
      { name: '셀럽 언급', value: metrics.celebMentions, trend: metrics.celebMentions > 15 ? 'up' as const : 'neutral' as const },
      { name: '품절률', value: metrics.soldOutRate, trend: metrics.soldOutRate > 50 ? 'up' as const : 'neutral' as const },
      { name: '평균 웨이팅', value: metrics.waitTime, trend: metrics.waitTime > 30 ? 'up' as const : 'down' as const },
    ];
  }, [metrics]);

  const chartData = useMemo(() => {
    if (!trendsData?.trends || trendsData.trends.length === 0) return [];

    const mainKeywords = ['두바이 초콜릿', '두쫀쿠', '쫀득 쿠키', '몬트쿠키'];
    const weights: Record<string, number> = {
      '두바이 초콜릿': 0.35,
      '두쫀쿠': 0.30,
      '쫀득 쿠키': 0.20,
      '몬트쿠키': 0.15,
    };

    const mainTrends = trendsData.trends.filter(t => mainKeywords.includes(t.keyword));
    if (mainTrends.length === 0) return [];

    const dateMap = new Map<string, { total: number; estimatedCount: number; totalCount: number }>();

    for (const trend of mainTrends) {
      const weight = weights[trend.keyword] || 0.25;
      for (const item of trend.history) {
        const existing = dateMap.get(item.date);
        if (existing) {
          existing.total += item.value * 100 * weight;
          existing.totalCount += 1;
          if (item.estimated) existing.estimatedCount += 1;
        } else {
          dateMap.set(item.date, {
            total: item.value * 100 * weight,
            totalCount: 1,
            estimatedCount: item.estimated ? 1 : 0,
          });
        }
      }
    }

    const sortedDates = Array.from(dateMap.keys()).sort();

    const BASE_INDEX = 8000;
    const TREND_MULTIPLIER = 2;

    return sortedDates.map((date) => {
      const data = dateMap.get(date)!;
      const isEstimated = data.estimatedCount === data.totalCount && data.totalCount > 0;
      return {
        date,
        value: Math.round(BASE_INDEX + data.total * TREND_MULTIPLIER),
        estimated: isEstimated,
      };
    });
  }, [trendsData]);

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
  };

  return (
    <div className="px-4 space-y-6">
      <section className="card">
        <div className="flex items-center justify-between mb-2">
          <h2 className="text-sm text-[var(--text-secondary)]">DJJK 종합지수</h2>
          <div className="flex items-center gap-2">
            <span className="text-xs text-[var(--text-tertiary)]">
              {indexData ? formatTime(indexData.timestamp) : '--:--'} 기준
            </span>
            <button
              onClick={() => refetch()}
              className="p-1 text-[var(--text-tertiary)] hover:text-white transition-colors"
              disabled={isLoading}
            >
              <RefreshCw size={14} className={isLoading ? 'animate-spin' : ''} />
            </button>
          </div>
        </div>
        {isLoading && !indexData ? (
          <div className="h-[300px] flex items-center justify-center">
            <Loader2 className="animate-spin text-[var(--text-tertiary)]" size={32} />
          </div>
        ) : (
          <>
            <div className="flex items-baseline gap-3 mb-1">
              <span className="text-3xl font-bold text-white">
                {(indexData?.value ?? 0).toLocaleString()}
              </span>
              <div
                className={`flex items-center gap-1 ${
                  isPositive ? 'text-up' : 'text-down'
                }`}
              >
                {isPositive ? (
                  <TrendingUp size={20} />
                ) : (
                  <TrendingDown size={20} />
                )}
                <span className="font-semibold">
                  {isPositive ? '+' : ''}{(indexData?.changePercent ?? 0).toFixed(2)}%
                </span>
              </div>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mb-4">
              &ldquo;{indexData?.headline ?? '데이터 로딩 중...'}&rdquo;
            </p>
            <div className="flex gap-1.5 mb-4 overflow-x-auto">
              {(['15M', '1H', '4H', '1D', '1W', '1M'] as const).map((period) => (
                <button
                  key={period}
                  onClick={() => setChartPeriod(period)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-full transition-colors whitespace-nowrap ${
                    chartPeriod === period
                      ? 'bg-[var(--accent-primary)] text-white'
                      : 'bg-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--divider)]'
                  }`}
                >
                  {period}
                </button>
              ))}
            </div>
            <div className="h-[200px]">
              <IndexChart
                isPositive={isPositive}
                height={200}
                data={chartData}
                currentValue={indexData?.value}
              />
            </div>
            <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-[var(--card-border)]">
              {(indexData?.components ?? []).map((component) => (
                <div key={component.name} className="flex justify-between items-center">
                  <span className="text-xs text-[var(--text-tertiary)]">
                    {component.name}
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      component.change >= 0 ? 'text-up' : 'text-down'
                    }`}
                  >
                    {component.change >= 0 ? '+' : ''}{component.change.toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      <section className="card">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <AlertTriangle size={18} className="text-[var(--accent-warning)]" />
            <h2 className="font-semibold text-white">FOMO 지수</h2>
          </div>
          <span className="text-xs text-[var(--text-tertiary)]">실시간</span>
        </div>
        <FOMOGauge
          value={fomoValue}
          level={fomoInfo.label}
          description={fomoInfo.description}
        />
        <div className="mt-6 space-y-2">
          {fomoFactors.map((factor) => (
            <div key={factor.name} className="flex justify-between items-center">
              <span className="text-sm text-[var(--text-secondary)]">
                {factor.name}
              </span>
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-white">
                  {typeof factor.value === 'number' && factor.value > 1000
                    ? `${(factor.value / 1000).toFixed(1)}K`
                    : factor.value}
                  {factor.name === '품절률' && '%'}
                  {factor.name === '평균 웨이팅' && '분'}
                </span>
                {factor.trend === 'up' && (
                  <TrendingUp size={14} className="text-up" />
                )}
                {factor.trend === 'down' && (
                  <TrendingDown size={14} className="text-down" />
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
      <section className="card">
        <div className="flex items-start justify-between mb-3">
          <div className="flex items-center gap-2">
            <Target size={16} className="text-[var(--accent-primary)]" />
            <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--card-border)] text-[var(--text-secondary)]">
              주간예측
            </span>
          </div>
          <div className="flex items-center gap-1 text-xs text-[var(--text-tertiary)]">
            7일 후 마감
          </div>
        </div>
        <h3 className="font-semibold text-white mb-2">
          다음 주 DJJK 지수는 상승할까?
        </h3>
        <p className="text-sm text-[var(--text-secondary)] mb-4">
          현재 지수 {(indexData?.value ?? 0).toLocaleString()} 기준
        </p>
        <div className="space-y-2 mb-4">
          {[
            { id: 'up', text: '상승한다', participants: 1847, odds: 1.8 },
            { id: 'down', text: '하락한다', participants: 1253, odds: 2.2 },
          ].map((option) => {
            const isSelected = prediction === option.id;
            const totalParticipants = 3100;
            const percentage = (option.participants / totalParticipants) * 100;

            return (
              <button
                key={option.id}
                onClick={() => !hasPredicted && setPrediction(option.id as 'up' | 'down')}
                disabled={hasPredicted}
                className={`relative w-full overflow-hidden rounded-xl border transition-all ${
                  isSelected
                    ? 'border-[var(--accent-primary)] bg-[rgba(49,130,246,0.1)]'
                    : 'border-[var(--card-border)] bg-[var(--background)] hover:border-[var(--text-tertiary)]'
                } disabled:cursor-default`}
              >
                <div
                  className="absolute inset-y-0 left-0 bg-[var(--card-border)] opacity-30"
                  style={{ width: `${percentage}%` }}
                />
                <div className="relative flex items-center justify-between p-3">
                  <div className="flex items-center gap-2">
                    {isSelected && (
                      <div className="w-2 h-2 rounded-full bg-[var(--accent-primary)]" />
                    )}
                    <span className={`text-sm font-medium ${isSelected ? 'text-[var(--accent-primary)]' : 'text-white'}`}>
                      {option.text}
                    </span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-[var(--text-tertiary)]">
                      {option.participants.toLocaleString()}명
                    </span>
                    <span className="text-sm font-medium text-[var(--accent-warning)]">
                      x{option.odds.toFixed(1)}
                    </span>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
        <div className="flex items-center justify-between">
          <div className="text-xs text-[var(--text-tertiary)]">
            3,100명 참여
          </div>
          {hasPredicted ? (
            <div className="text-sm text-[var(--text-secondary)]">
              참여완료 · 100 코인
            </div>
          ) : (
            <button
              onClick={() => {
                if (!isLoggedIn || !prediction) return;
                setHasPredicted(true);
                updateCoins(-100);
              }}
              disabled={!isLoggedIn || !prediction}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-[var(--accent-primary)] text-white hover:opacity-90 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {!isLoggedIn ? '로그인 필요' : '100 코인 베팅'}
            </button>
          )}
        </div>
      </section>
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-white">실시간 인기 종목</h2>
          <Link
            href="/stocks"
            className="flex items-center gap-1 text-sm text-[var(--accent-primary)]"
          >
            전체보기
            <ChevronRight size={16} />
          </Link>
        </div>
        <div className="flex flex-col gap-4">
          {topStocks.map((stock, index) => (
            <StockCard key={stock.id} stock={stock} rank={index + 1} />
          ))}
        </div>
      </section>
      <section>
        <div className="flex items-center justify-between mb-3">
          <h2 className="font-semibold text-white">오늘의 시황</h2>
        </div>
        <div className="space-y-3">
          {(trendsData?.news ?? []).slice(0, 4).map((news) => (
            <NewsCard key={news.id} news={news} />
          ))}
        </div>
      </section>
    </div>
  );
}
