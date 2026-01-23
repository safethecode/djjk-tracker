"use client";

import {
  AlertTriangle,
  ChevronRight,
  Clock,
  Loader2,
  RefreshCw,
  Target,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { FOMOGauge } from "@/components/charts/FOMOGauge";
import { IndexChart } from "@/components/charts/IndexChart";
import { LoginModal } from "@/components/common/LoginModal";
import { NewsCard } from "@/components/common/NewsCard";
import { StockCard } from "@/components/stocks/StockCard";
import { useAuth } from "@/hooks/useAuth";
import { useTrends } from "@/hooks/useTrends";
import { FOMO_LEVEL_DESCRIPTIONS } from "@/lib/constants";
import type { Prediction } from "@/types";

const fetcher = (url: string) => fetch(url).then((res) => res.json());
const authFetcher = async ([url, token]: [string, string]) => {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
};

export default function Home() {
  const [chartPeriod, setChartPeriod] = useState<
    "15M" | "1H" | "4H" | "1D" | "1W" | "1M"
  >("1M");
  const {
    data: trendsData,
    isLoading,
    refetch,
  } = useTrends(60_000, chartPeriod);
  const { user, isLoggedIn, sendOtp, verifyOtp, setCoinsLocal, getToken } =
    useAuth();
  const [selectedOptionId, setSelectedOptionId] = useState<string | null>(null);
  const [isSubmittingBet, setIsSubmittingBet] = useState(false);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const { data: predictionsData, mutate: mutatePredictions } = useSWR<{
    success: boolean;
    data: Prediction[];
  }>("/api/predictions", fetcher, { refreshInterval: 30_000 });

  const token = isLoggedIn ? getToken() : null;
  const { data: userBetsData, mutate: mutateUserBets } = useSWR<{
    success: boolean;
    data: Array<{ predictionId: string; optionId: string; amount: number }>;
  }>(isLoggedIn && token ? ["/api/predictions/my", token] : null, authFetcher);

  const featuredPrediction = useMemo(() => {
    if (!predictionsData?.success) {
      return null;
    }
    return (
      predictionsData.data.find(
        (p) => p.category === "trend" && p.status === "active"
      ) || predictionsData.data[0]
    );
  }, [predictionsData]);

  const userBetOnFeatured = useMemo(() => {
    if (!(featuredPrediction && userBetsData?.success)) {
      return null;
    }
    return userBetsData.data.find(
      (b) => b.predictionId === featuredPrediction.id
    );
  }, [featuredPrediction, userBetsData]);

  const indexData = trendsData?.index;
  const metrics = trendsData?.metrics;

  const isPositive = (indexData?.changePercent ?? 0) >= 0;

  const topStocks = useMemo(() => {
    if (!trendsData?.stocks) {
      return [];
    }
    return [...trendsData.stocks]
      .sort((a, b) => b.changePercent - a.changePercent)
      .slice(0, 5);
  }, [trendsData?.stocks]);

  const fomoValue = useMemo(() => {
    if (!metrics) {
      return 50;
    }
    const soldOutFactor = metrics.soldOutRate * 0.4;
    const waitFactor = Math.min(metrics.waitTime / 60, 1) * 30;
    const celebFactor = Math.min(metrics.celebMentions / 30, 1) * 30;
    return Math.min(100, soldOutFactor + waitFactor + celebFactor);
  }, [metrics]);

  const fomoLevel = useMemo(() => {
    if (fomoValue < 25) {
      return "extreme_fear";
    }
    if (fomoValue < 45) {
      return "fear";
    }
    if (fomoValue < 55) {
      return "neutral";
    }
    if (fomoValue < 75) {
      return "greed";
    }
    return "extreme_greed";
  }, [fomoValue]);

  const fomoInfo = FOMO_LEVEL_DESCRIPTIONS[fomoLevel] || {
    label: "중립",
    description: "관망세 지속",
  };

  const fomoFactors = useMemo(() => {
    if (!metrics) {
      return [];
    }
    return [
      {
        name: "인스타 게시물",
        value: metrics.instaHashtagCount,
        trend: "up" as const,
      },
      {
        name: "셀럽 언급",
        value: metrics.celebMentions,
        trend:
          metrics.celebMentions > 15 ? ("up" as const) : ("neutral" as const),
      },
      {
        name: "품절률",
        value: metrics.soldOutRate,
        trend:
          metrics.soldOutRate > 50 ? ("up" as const) : ("neutral" as const),
      },
      {
        name: "평균 웨이팅",
        value: metrics.waitTime,
        trend: metrics.waitTime > 30 ? ("up" as const) : ("down" as const),
      },
    ];
  }, [metrics]);

  const chartData = useMemo(() => {
    if (!trendsData?.trends || trendsData.trends.length === 0) {
      return [];
    }

    const mainKeywords = ["두바이 초콜릿", "두쫀쿠", "쫀득 쿠키", "몬트쿠키"];
    const weights: Record<string, number> = {
      "두바이 초콜릿": 0.35,
      두쫀쿠: 0.3,
      "쫀득 쿠키": 0.2,
      몬트쿠키: 0.15,
    };

    const mainTrends = trendsData.trends.filter((t) =>
      mainKeywords.includes(t.keyword)
    );
    if (mainTrends.length === 0) {
      return [];
    }

    const dateMap = new Map<
      string,
      { total: number; estimatedCount: number; totalCount: number }
    >();

    for (const trend of mainTrends) {
      const weight = weights[trend.keyword] || 0.25;
      for (const item of trend.history) {
        const existing = dateMap.get(item.date);
        if (existing) {
          existing.total += item.value * 100 * weight;
          existing.totalCount += 1;
          if (item.estimated) {
            existing.estimatedCount += 1;
          }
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
      const isEstimated =
        data.estimatedCount === data.totalCount && data.totalCount > 0;
      return {
        date,
        value: Math.round(BASE_INDEX + data.total * TREND_MULTIPLIER),
        estimated: isEstimated,
      };
    });
  }, [trendsData]);

  const formatTime = (timestamp: number) => {
    const date = new Date(timestamp);
    return `${date.getHours().toString().padStart(2, "0")}:${date.getMinutes().toString().padStart(2, "0")}`;
  };

  const getTimeRemaining = (endDate: number) => {
    const diff = endDate - Date.now();
    if (diff <= 0) {
      return "마감됨";
    }
    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    if (days > 0) {
      return `${days}일 ${hours}시간 남음`;
    }
    return `${hours}시간 남음`;
  };

  const handleFeaturedBet = async () => {
    if (!isLoggedIn) {
      setShowLoginModal(true);
      return;
    }
    if (!(featuredPrediction && selectedOptionId)) {
      return;
    }
    if (!user || user.coins < 100) {
      alert("코인이 부족합니다!");
      return;
    }

    setIsSubmittingBet(true);
    try {
      const token = getToken();
      const response = await fetch("/api/predictions/bet", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          predictionId: featuredPrediction.id,
          optionId: selectedOptionId,
          amount: 100,
        }),
      });

      const result = await response.json();
      if (!result.success) {
        alert(result.error || "베팅에 실패했습니다");
        return;
      }

      if (result.data?.remainingCoins !== undefined) {
        setCoinsLocal(result.data.remainingCoins);
      }
      mutateUserBets();
      mutatePredictions();
      setSelectedOptionId(null);
    } catch (error) {
      console.error("Bet error:", error);
      alert("베팅 처리 중 오류가 발생했습니다");
    } finally {
      setIsSubmittingBet(false);
    }
  };

  return (
    <div className="space-y-6 px-4">
      <section className="card">
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[var(--text-secondary)] text-sm">
            DJJK 종합지수
          </h2>
          <div className="flex items-center gap-2">
            <span className="text-[var(--text-tertiary)] text-xs">
              {indexData ? formatTime(indexData.timestamp) : "--:--"} 기준
            </span>
            <button
              className="p-1 text-[var(--text-tertiary)] transition-colors hover:text-white"
              disabled={isLoading}
              onClick={() => refetch()}
            >
              <RefreshCw
                className={isLoading ? "animate-spin" : ""}
                size={14}
              />
            </button>
          </div>
        </div>
        {isLoading && !indexData ? (
          <div className="flex h-[300px] items-center justify-center">
            <Loader2
              className="animate-spin text-[var(--text-tertiary)]"
              size={32}
            />
          </div>
        ) : (
          <>
            <div className="mb-1 flex items-baseline gap-3">
              <span className="font-bold text-3xl text-white">
                {(indexData?.value ?? 0).toLocaleString()}
              </span>
              <div
                className={`flex items-center gap-1 ${
                  isPositive ? "text-up" : "text-down"
                }`}
              >
                {isPositive ? (
                  <TrendingUp size={20} />
                ) : (
                  <TrendingDown size={20} />
                )}
                <span className="font-semibold">
                  {isPositive ? "+" : ""}
                  {(indexData?.changePercent ?? 0).toFixed(2)}%
                </span>
              </div>
            </div>
            <p className="mb-4 text-[var(--text-secondary)] text-sm">
              &ldquo;{indexData?.headline ?? "데이터 로딩 중..."}&rdquo;
            </p>
            <div className="mb-4 flex gap-1.5 overflow-x-auto">
              {(["15M", "1H", "4H", "1D", "1W", "1M"] as const).map(
                (period) => (
                  <button
                    className={`whitespace-nowrap rounded-full px-2.5 py-1 font-medium text-xs transition-colors ${
                      chartPeriod === period
                        ? "bg-[var(--accent-primary)] text-white"
                        : "bg-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--divider)]"
                    }`}
                    key={period}
                    onClick={() => setChartPeriod(period)}
                  >
                    {period}
                  </button>
                )
              )}
            </div>
            <div className="h-[200px]">
              <IndexChart
                currentValue={indexData?.value}
                data={chartData}
                height={200}
                isPositive={isPositive}
              />
            </div>
            <div className="mt-4 grid grid-cols-2 gap-3 border-[var(--card-border)] border-t pt-4">
              {(indexData?.components ?? []).map((component) => (
                <div
                  className="flex items-center justify-between"
                  key={component.name}
                >
                  <span className="text-[var(--text-tertiary)] text-xs">
                    {component.name}
                  </span>
                  <span
                    className={`font-medium text-xs ${
                      component.change >= 0 ? "text-up" : "text-down"
                    }`}
                  >
                    {component.change >= 0 ? "+" : ""}
                    {component.change.toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>
          </>
        )}
      </section>
      <section className="card">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="text-[var(--accent-warning)]" size={18} />
            <h2 className="font-semibold text-white">FOMO 지수</h2>
          </div>
          <span className="text-[var(--text-tertiary)] text-xs">실시간</span>
        </div>
        <FOMOGauge
          description={fomoInfo.description}
          level={fomoInfo.label}
          value={fomoValue}
        />
        <div className="mt-6 space-y-2">
          {fomoFactors.map((factor) => (
            <div
              className="flex items-center justify-between"
              key={factor.name}
            >
              <span className="text-[var(--text-secondary)] text-sm">
                {factor.name}
              </span>
              <div className="flex items-center gap-2">
                <span className="font-medium text-sm text-white">
                  {typeof factor.value === "number" && factor.value > 1000
                    ? `${(factor.value / 1000).toFixed(1)}K`
                    : factor.value}
                  {factor.name === "품절률" && "%"}
                  {factor.name === "평균 웨이팅" && "분"}
                </span>
                {factor.trend === "up" && (
                  <TrendingUp className="text-up" size={14} />
                )}
                {factor.trend === "down" && (
                  <TrendingDown className="text-down" size={14} />
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
      {featuredPrediction && (
        <section className="card">
          <div className="mb-3 flex items-start justify-between">
            <div className="flex items-center gap-2">
              <Target className="text-[var(--accent-primary)]" size={16} />
              <span className="rounded-full bg-[var(--card-border)] px-2 py-0.5 text-[var(--text-secondary)] text-xs">
                주간예측
              </span>
            </div>
            <div className="flex items-center gap-1 text-[var(--text-tertiary)] text-xs">
              <Clock size={12} />
              {getTimeRemaining(featuredPrediction.endDate)}
            </div>
          </div>
          <h3 className="mb-2 font-semibold text-white">
            {featuredPrediction.question}
          </h3>
          <p className="mb-4 text-[var(--text-secondary)] text-sm">
            {featuredPrediction.description ||
              `현재 지수 ${(indexData?.value ?? 0).toLocaleString()} 기준`}
          </p>
          <div className="mb-4 space-y-2">
            {featuredPrediction.options.map((option) => {
              const isUserBet = userBetOnFeatured?.optionId === option.id;
              const isSelected = selectedOptionId === option.id || isUserBet;
              const percentage =
                featuredPrediction.totalParticipants > 0
                  ? (option.participants /
                      featuredPrediction.totalParticipants) *
                    100
                  : 0;

              return (
                <button
                  className={`relative w-full overflow-hidden rounded-xl border transition-all ${
                    isSelected
                      ? "border-[var(--accent-primary)] bg-[rgba(49,130,246,0.1)]"
                      : "border-[var(--card-border)] bg-[var(--background)] hover:border-[var(--text-tertiary)]"
                  } disabled:cursor-default`}
                  disabled={!!userBetOnFeatured}
                  key={option.id}
                  onClick={() =>
                    !userBetOnFeatured && setSelectedOptionId(option.id)
                  }
                >
                  <div
                    className="absolute inset-y-0 left-0 bg-[var(--card-border)] opacity-30"
                    style={{ width: `${percentage}%` }}
                  />
                  <div className="relative flex items-center justify-between p-3">
                    <div className="flex items-center gap-2">
                      {isSelected && (
                        <div className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" />
                      )}
                      <span
                        className={`font-medium text-sm ${isSelected ? "text-[var(--accent-primary)]" : "text-white"}`}
                      >
                        {option.text}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="text-[var(--text-tertiary)] text-xs">
                        {option.participants.toLocaleString()}명
                      </span>
                      <span className="font-medium text-[var(--accent-warning)] text-sm">
                        x{option.odds.toFixed(1)}
                      </span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
          <div className="flex items-center justify-between">
            <div className="text-[var(--text-tertiary)] text-xs">
              {featuredPrediction.totalParticipants.toLocaleString()}명 참여
            </div>
            {userBetOnFeatured ? (
              <div className="text-[var(--text-secondary)] text-sm">
                참여완료 · {userBetOnFeatured.amount} 코인
              </div>
            ) : (
              <button
                className="flex items-center gap-2 rounded-lg bg-[var(--accent-primary)] px-4 py-2 font-medium text-sm text-white transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
                disabled={!selectedOptionId || isSubmittingBet}
                onClick={handleFeaturedBet}
              >
                {isSubmittingBet ? (
                  <>
                    <Loader2 className="animate-spin" size={14} />
                    처리 중...
                  </>
                ) : (
                  "100 코인 베팅"
                )}
              </button>
            )}
          </div>
        </section>
      )}
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-white">실시간 인기 종목</h2>
          <Link
            className="flex items-center gap-1 text-[var(--accent-primary)] text-sm"
            href="/stocks"
          >
            전체보기
            <ChevronRight size={16} />
          </Link>
        </div>
        <div className="flex flex-col gap-4">
          {topStocks.map((stock, index) => (
            <StockCard key={stock.id} rank={index + 1} stock={stock} />
          ))}
        </div>
      </section>
      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold text-white">오늘의 시황</h2>
        </div>
        <div className="space-y-3">
          {(trendsData?.news ?? []).slice(0, 4).map((news) => (
            <NewsCard key={news.id} news={news} />
          ))}
        </div>
      </section>
      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onSendOtp={sendOtp}
        onVerifyOtp={verifyOtp}
      />
    </div>
  );
}
