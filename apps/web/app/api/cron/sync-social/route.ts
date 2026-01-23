import { type NextRequest, NextResponse } from "next/server";
import { CACHE_TTL, cache } from "@/lib/cache";
import { collectSocialMetrics, scrapeNaverBlog } from "@/lib/external/scraper";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

function verifyCronSecret(request: NextRequest): boolean {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (authHeader === `Bearer ${cronSecret}`) {
    return true;
  }

  if (process.env.NODE_ENV === "development") {
    return true;
  }

  return false;
}

export async function GET(request: NextRequest) {
  if (!verifyCronSecret(request)) {
    return NextResponse.json(
      { success: false, error: "Unauthorized" },
      { status: 401 }
    );
  }

  const startTime = Date.now();

  try {
    const keywords = ["두쫀쿠", "두바이초콜릿", "몬트쿠키", "쫀득쿠키"];

    const socialMetrics = await collectSocialMetrics(keywords);

    const blogTrends: Record<string, { postCount: number }> = {};
    for (const keyword of keywords) {
      const blogData = await scrapeNaverBlog(keyword);
      blogTrends[keyword] = { postCount: blogData.postCount };
    }

    cache.set("social:metrics", socialMetrics, CACHE_TTL.SOCIAL);
    cache.set("social:blog_trends", blogTrends, CACHE_TTL.SOCIAL);

    const historyKey = `social:history:${new Date().toISOString().split("T")[0]}`;
    const existingHistory =
      cache.get<Array<{ timestamp: number; data: typeof socialMetrics }>>(
        historyKey
      ) || [];
    existingHistory.push({
      timestamp: Date.now(),
      data: socialMetrics,
    });
    cache.set(historyKey, existingHistory, 24 * 60 * 60 * 1000);

    const duration = Date.now() - startTime;

    return NextResponse.json({
      success: true,
      data: {
        socialMetrics: {
          totalMentions: socialMetrics.totalMentions,
          overallTrend: socialMetrics.overallTrend,
          instagram: Object.fromEntries(
            Object.entries(socialMetrics.instagram).map(([k, v]) => [
              k,
              { count: v.count, trend: v.trend },
            ])
          ),
          tiktok: Object.fromEntries(
            Object.entries(socialMetrics.tiktok).map(([k, v]) => [
              k,
              { count: v.count, trend: v.trend },
            ])
          ),
        },
        blogTrends,
        duration: `${duration}ms`,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Social sync cron error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Sync failed",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
