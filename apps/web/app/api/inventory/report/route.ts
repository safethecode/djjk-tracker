import { type NextRequest, NextResponse } from "next/server";
import { createReport, getStoreReports, voteReport } from "@/lib/inventory";
import type { InventoryStatus, ReportType } from "@/types/inventory";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const storeId = searchParams.get("storeId");
    const limit = Number.parseInt(searchParams.get("limit") || "10", 10);

    if (!storeId) {
      return NextResponse.json(
        { success: false, error: "storeId is required" },
        { status: 400 }
      );
    }

    const reports = getStoreReports(storeId, limit);

    return NextResponse.json({
      success: true,
      data: {
        reports,
        total: reports.length,
      },
    });
  } catch (error) {
    console.error("Report fetch error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to fetch reports" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();

    const { storeId, type, data, userId } = body;

    if (!(storeId && type)) {
      return NextResponse.json(
        { success: false, error: "storeId and type are required" },
        { status: 400 }
      );
    }

    const validTypes: ReportType[] = [
      "inventory",
      "wait_time",
      "new_store",
      "correction",
      "closure",
    ];
    if (!validTypes.includes(type)) {
      return NextResponse.json(
        { success: false, error: "Invalid report type" },
        { status: 400 }
      );
    }

    if (type === "inventory" && data?.status) {
      const validStatuses: InventoryStatus[] = [
        "available",
        "low_stock",
        "sold_out",
        "unknown",
      ];
      if (!validStatuses.includes(data.status)) {
        return NextResponse.json(
          { success: false, error: "Invalid inventory status" },
          { status: 400 }
        );
      }
    }

    const reportUserId = userId || `anonymous_${Date.now()}`;

    const report = await createReport(reportUserId, {
      storeId,
      type,
      data: data || {},
    });

    return NextResponse.json({
      success: true,
      data: report,
      message: "제보가 등록되었습니다. 감사합니다!",
    });
  } catch (error) {
    console.error("Report creation error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to create report" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const body = await request.json();

    const { reportId, userId, voteType } = body;

    if (!(reportId && voteType)) {
      return NextResponse.json(
        { success: false, error: "reportId and voteType are required" },
        { status: 400 }
      );
    }

    if (voteType !== "up" && voteType !== "down") {
      return NextResponse.json(
        { success: false, error: 'voteType must be "up" or "down"' },
        { status: 400 }
      );
    }

    const voterUserId = userId || `anonymous_${Date.now()}`;
    const report = await voteReport(reportId, voterUserId, voteType);

    if (!report) {
      return NextResponse.json(
        { success: false, error: "Report not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: report,
    });
  } catch (error) {
    console.error("Vote error:", error);
    return NextResponse.json(
      { success: false, error: "Failed to vote" },
      { status: 500 }
    );
  }
}
