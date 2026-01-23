import { type NextRequest, NextResponse } from "next/server";
import { runScrapingJob } from "@/lib/external/scraper";
import { syncInventoryFromScraping } from "@/lib/inventory";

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
    const scrapingResult = await runScrapingJob();

    const syncedCount = await syncInventoryFromScraping();

    const duration = Date.now() - startTime;

    return NextResponse.json({
      success: true,
      data: {
        scrapingResult,
        syncedCount,
        duration: `${duration}ms`,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Inventory sync cron error:", error);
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
