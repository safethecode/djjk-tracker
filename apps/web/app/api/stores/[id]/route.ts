import { type NextRequest, NextResponse } from "next/server";
import { getStoreById, isStoreOpen, updateStore } from "@/lib/stores";

export const dynamic = "force-dynamic";

export async function GET(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const store = await getStoreById(id);

    if (!store) {
      return NextResponse.json(
        {
          success: false,
          error: "Store not found",
        },
        { status: 404 }
      );
    }

    const isOpen = isStoreOpen(store);

    return NextResponse.json({
      success: true,
      data: {
        ...store,
        isOpen,
      },
    });
  } catch (error) {
    console.error("Store detail API error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to fetch store",
      },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await request.json();

    body.id = undefined;
    body.createdAt = undefined;
    body.source = undefined;

    const updatedStore = await updateStore(id, body);

    if (!updatedStore) {
      return NextResponse.json(
        {
          success: false,
          error: "Store not found",
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: updatedStore,
    });
  } catch (error) {
    console.error("Store update error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "Failed to update store",
      },
      { status: 500 }
    );
  }
}
