import { type NextRequest, NextResponse } from "next/server";
import {
  calculateDJJKIndex,
  fetchCachedMetrics,
  fetchNaverDataLabTrend,
  fetchNaverNews,
  generateDynamicStocksFromDB,
  type RealNews,
  type TrendData,
  type TrendPeriod,
} from "@/lib/trends";

function generateSmartHeadline(
  trends: TrendData[],
  news: RealNews[],
  metrics: { soldOutRate: number; waitTime: number; celebMentions: number },
  avgChange: number
): string {
  const headlines: { text: string; priority: number }[] = [];

  const sortedByChange = [...trends].sort(
    (a, b) => b.changePercent - a.changePercent
  );
  const topGainer = sortedByChange[0];
  const topLoser = sortedByChange.at(-1);

  if (topGainer && topGainer.changePercent > 50) {
    headlines.push({
      text: `'${topGainer.keyword}' 검색량 ${Math.round(topGainer.changePercent)}% 폭등, 상한가 직행`,
      priority: 95,
    });
  } else if (topGainer && topGainer.changePercent > 20) {
    headlines.push({
      text: `'${topGainer.keyword}' 급등세, 관심 집중`,
      priority: 80,
    });
  }

  if (topLoser && topLoser.changePercent < -30) {
    headlines.push({
      text: `'${topLoser.keyword}' 관심 급감, 트렌드 이탈 우려`,
      priority: 70,
    });
  }

  const sortedByInterest = [...trends].sort(
    (a, b) => b.currentInterest - a.currentInterest
  );
  const hottest = sortedByInterest[0];
  if (hottest && hottest.currentInterest >= 80) {
    headlines.push({
      text: `'${hottest.keyword}' 검색 1위, 시장 주도`,
      priority: 75,
    });
  }

  const bullishNews = news.filter((n) => n.sentiment === "bullish");
  const bearishNews = news.filter((n) => n.sentiment === "bearish");

  if (bullishNews.length >= 3) {
    headlines.push({
      text: "긍정 뉴스 다수, 매수 심리 강화",
      priority: 65,
    });
  }
  if (bearishNews.length >= 3) {
    headlines.push({
      text: "부정 뉴스 확산, 투자 심리 위축",
      priority: 65,
    });
  }

  if (metrics.soldOutRate > 80) {
    headlines.push({ text: "전국 품절 대란, 구하기 어려워", priority: 85 });
  } else if (metrics.soldOutRate > 60) {
    headlines.push({ text: "품절 속출, 오픈런 필수", priority: 70 });
  }

  if (metrics.waitTime > 50) {
    headlines.push({
      text: `평균 웨이팅 ${metrics.waitTime}분, 인내심 테스트`,
      priority: 80,
    });
  } else if (metrics.waitTime > 30) {
    headlines.push({
      text: `웨이팅 ${metrics.waitTime}분, 줄서기 각오해야`,
      priority: 60,
    });
  }

  if (metrics.celebMentions > 25) {
    headlines.push({ text: "셀럽 언급 폭증, SNS 바이럴 확산", priority: 75 });
  } else if (metrics.celebMentions > 15) {
    headlines.push({
      text: "인플루언서 관심 증가, 외국인 매수세 유입",
      priority: 60,
    });
  }

  if (avgChange > 15) {
    headlines.push({ text: "시장 과열, 상한가 터치", priority: 90 });
  } else if (avgChange > 8) {
    headlines.push({ text: "강세장 지속, 매수세 유입", priority: 70 });
  } else if (avgChange < -10) {
    headlines.push({ text: "시장 급락, 투매 우려", priority: 85 });
  } else if (avgChange < -3) {
    headlines.push({ text: "조정 국면, 관망세 지속", priority: 55 });
  }

  const hour = new Date().getHours();
  if (hour >= 11 && hour <= 13) {
    headlines.push({ text: "점심 시간 수요 폭증 예상", priority: 50 });
  } else if (hour >= 17 && hour <= 19) {
    headlines.push({ text: "퇴근길 오픈런 대기열 형성", priority: 50 });
  }

  const convenienceTrends = trends.filter((t) =>
    ["쫀득볼", "크런키 피스타치오"].includes(t.keyword)
  );
  const premiumTrends = trends.filter((t) =>
    ["몬트쿠키", "두바이 초콜릿", "카타이피"].includes(t.keyword)
  );

  const convAvg =
    convenienceTrends.reduce((s, t) => s + t.changePercent, 0) /
    (convenienceTrends.length || 1);
  const premAvg =
    premiumTrends.reduce((s, t) => s + t.changePercent, 0) /
    (premiumTrends.length || 1);

  if (convAvg > premAvg + 10) {
    headlines.push({
      text: "편의점 가성비 제품 강세, 대중화 가속",
      priority: 65,
    });
  } else if (premAvg > convAvg + 10) {
    headlines.push({ text: "프리미엄 제품 선호, 고급화 트렌드", priority: 65 });
  }

  headlines.sort((a, b) => b.priority - a.priority);

  return headlines[0]?.text || "두쫀쿠 시장 안정적 흐름";
}

const SEARCH_KEYWORDS = [
  "두바이 초콜릿",
  "두쫀쿠",
  "쫀득 쿠키",
  "몬트쿠키",
  "카타이피",
  "피스타치오 초콜릿",
  "두바이 디저트",
  "쫀득볼",
  "크런키 피스타치오",
];

export const dynamic = "force-dynamic";
export const revalidate = 0;

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const period = (searchParams.get("period") || "1M") as TrendPeriod;
    const forceRefresh = searchParams.get("refresh") === "true";
    const offset = Number.parseInt(searchParams.get("offset") || "0", 10);
    const limit = Number.parseInt(searchParams.get("limit") || "100", 10);

    const [trends, metrics, news] = await Promise.all([
      fetchNaverDataLabTrend(SEARCH_KEYWORDS, period),
      fetchCachedMetrics(forceRefresh),
      fetchNaverNews(),
    ]);

    const { soldOutRate, waitTime, instaCount, celebMentions } = metrics;

    const djjkIndex = calculateDJJKIndex(trends);

    const celebIndex = celebMentions * 80;

    const adjustedComponents = [
      {
        name: "검색량 지수",
        value: djjkIndex.value,
        weight: 0.3,
        change: djjkIndex.changePercent,
      },
      {
        name: "웨이팅 지수",
        value: waitTime * 40,
        weight: 0.2,
        change: waitTime > 30 ? 10 : -5,
      },
      {
        name: "품절률",
        value: soldOutRate * 30,
        weight: 0.2,
        change: soldOutRate > 50 ? 12 : -3,
      },
      {
        name: "셀럽 언급 지수",
        value: celebIndex,
        weight: 0.3,
        change: celebMentions > 15 ? 15 : -5,
      },
    ];

    const finalIndexValue = adjustedComponents.reduce(
      (sum, c) => sum + c.value * c.weight,
      0
    );

    const avgChange = adjustedComponents.reduce(
      (sum, c) => sum + c.change * c.weight,
      0
    );

    const headline = generateSmartHeadline(
      trends,
      news,
      { soldOutRate, waitTime, celebMentions },
      avgChange
    );

    const stocks = await generateDynamicStocksFromDB(trends, offset, limit);

    return NextResponse.json({
      success: true,
      data: {
        index: {
          value: Math.round(finalIndexValue),
          previousValue: Math.round(finalIndexValue / (1 + avgChange / 100)),
          changePercent: Math.round(avgChange * 100) / 100,
          components: adjustedComponents,
          headline,
          timestamp: Date.now(),
        },
        trends: trends.map((t) => ({
          keyword: t.keyword,
          interest: t.currentInterest,
          change: t.changePercent,
          history: t.history,
        })),
        stocks,
        news,
        metrics: {
          soldOutRate,
          waitTime,
          instaHashtagCount: instaCount,
          celebMentions,
        },
        timestamp: Date.now(),
      },
    });
  } catch (error) {
    console.error("Trends API error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch trends" },
      { status: 500 }
    );
  }
}
