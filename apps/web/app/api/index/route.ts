import { NextResponse } from "next/server";
import { DJJK_INDEX, STOCKS } from "@/lib/constants";
import { fetchCachedMetrics } from "@/lib/trends";

function calculateDJJKIndex() {
  const baseIndex = DJJK_INDEX;

  const timeNoise = Math.sin(Date.now() / 60_000) * 50;
  const randomNoise = (Math.random() - 0.5) * 30;

  const newValue = baseIndex.value + timeNoise + randomNoise;
  const changePercent =
    ((newValue - baseIndex.previousValue) / baseIndex.previousValue) * 100;

  return {
    value: Math.round(newValue * 100) / 100,
    previousValue: baseIndex.previousValue,
    changePercent: Math.round(changePercent * 100) / 100,
    timestamp: Date.now(),
    components: baseIndex.components.map((c) => ({
      ...c,
      value: c.value + Math.round((Math.random() - 0.5) * 50),
      change: c.change + (Math.random() - 0.5) * 2,
    })),
    headline: baseIndex.headline,
  };
}

interface Metrics {
  soldOutRate: number;
  waitTime: number;
  instaCount: number;
  celebMentions: number;
}

function calculateFOMOIndex(metrics: Metrics) {
  const { soldOutRate, waitTime, instaCount, celebMentions } = metrics;

  const instaScore = Math.min(100, (instaCount / 50_000) * 100);
  const soldOutScore = soldOutRate;
  const waitScore = Math.min(100, (waitTime / 60) * 100);
  const celebScore = Math.min(100, celebMentions);

  const fomoValue =
    instaScore * 0.25 +
    soldOutScore * 0.25 +
    waitScore * 0.25 +
    celebScore * 0.25;

  const noise = (Math.random() - 0.5) * 3;
  const newValue = Math.min(100, Math.max(0, fomoValue + noise));

  let level: string;
  if (newValue < 25) {
    level = "extreme_fear";
  } else if (newValue < 45) {
    level = "fear";
  } else if (newValue < 55) {
    level = "neutral";
  } else if (newValue < 75) {
    level = "greed";
  } else {
    level = "extreme_greed";
  }

  const descriptions: Record<string, string> = {
    extreme_fear: "매수 기회일 수도?",
    fear: "시장이 위축되고 있습니다",
    neutral: "관망세가 이어지고 있습니다",
    greed: "과열 주의",
    extreme_greed: "지금 안 사면 후회합니다",
  };

  const instaChange =
    instaScore > 50 ? "up" : instaScore < 30 ? "down" : "neutral";
  const soldOutChange =
    soldOutRate > 70 ? "up" : soldOutRate < 40 ? "down" : "neutral";
  const waitChange = waitTime > 30 ? "up" : waitTime < 15 ? "down" : "neutral";
  const celebChange =
    celebMentions > 70 ? "up" : celebMentions < 30 ? "down" : "neutral";

  return {
    value: Math.round(newValue * 10) / 10,
    level,
    description: descriptions[level],
    factors: [
      {
        name: "인스타 게시물",
        value: Math.round((instaCount / 1000) * 10) / 10,
        unit: "K",
        trend: instaChange,
      },
      { name: "셀럽 언급", value: celebMentions, trend: celebChange },
      { name: "품절률", value: soldOutRate, unit: "%", trend: soldOutChange },
      { name: "평균 웨이팅", value: waitTime, unit: "분", trend: waitChange },
    ],
    timestamp: Date.now(),
  };
}

function getMarketStats() {
  const totalVolume = STOCKS.reduce((sum, s) => sum + s.volume, 0);
  const avgChange =
    STOCKS.reduce((sum, s) => sum + s.changePercent, 0) / STOCKS.length;
  const risers = STOCKS.filter((s) => s.changePercent > 0).length;
  const fallers = STOCKS.filter((s) => s.changePercent < 0).length;

  return {
    totalVolume,
    avgChange: Math.round(avgChange * 100) / 100,
    risers,
    fallers,
    unchanged: STOCKS.length - risers - fallers,
  };
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const forceRefresh = searchParams.get("refresh") === "true";
  const metrics = await fetchCachedMetrics(forceRefresh);
  const djjkIndex = calculateDJJKIndex();
  const fomoIndex = calculateFOMOIndex(metrics);
  const marketStats = getMarketStats();

  return NextResponse.json({
    success: true,
    data: {
      djjk: djjkIndex,
      fomo: fomoIndex,
      market: marketStats,
      metrics: {
        instaCount: metrics.instaCount,
        celebMentions: metrics.celebMentions,
        soldOutRate: metrics.soldOutRate,
        waitTime: metrics.waitTime,
      },
      timestamp: Date.now(),
    },
  });
}
