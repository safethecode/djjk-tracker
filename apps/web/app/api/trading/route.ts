import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        { success: false, error: "인증이 필요합니다" },
        { status: 401 }
      );
    }

    const token = authHeader.slice(7);
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: `Bearer ${token}` } },
    });

    const {
      data: { user: authUser },
      error: authError,
    } = await supabase.auth.getUser();
    if (authError || !authUser) {
      return NextResponse.json(
        { success: false, error: "인증이 만료되었습니다" },
        { status: 401 }
      );
    }

    const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const body = await request.json();
    const { action, stockId, stockName, ticker, quantity, price } = body;

    if (!(action && stockId && quantity && price)) {
      return NextResponse.json(
        { success: false, error: "필수 파라미터가 누락되었습니다" },
        { status: 400 }
      );
    }

    const { data: userData } = await supabaseAdmin
      .from("users")
      .select("coins")
      .eq("id", authUser.id)
      .single();

    if (!userData) {
      return NextResponse.json(
        { success: false, error: "유저 정보를 찾을 수 없습니다" },
        { status: 404 }
      );
    }

    const totalCost = quantity * price;

    if (action === "buy") {
      if (userData.coins < totalCost) {
        return NextResponse.json(
          {
            success: false,
            error: `코인이 부족합니다. 필요: ${totalCost.toLocaleString()}, 보유: ${userData.coins.toLocaleString()}`,
          },
          { status: 400 }
        );
      }

      const { data: existingPosition } = await supabaseAdmin
        .from("user_portfolio")
        .select("*")
        .eq("user_id", authUser.id)
        .eq("stock_id", stockId)
        .single();

      if (existingPosition) {
        const newQuantity = existingPosition.quantity + quantity;
        const newTotalCost =
          existingPosition.quantity * existingPosition.avg_price + totalCost;
        const newAvgPrice = Math.round(newTotalCost / newQuantity);

        const { error: updateError } = await supabaseAdmin
          .from("user_portfolio")
          .update({
            quantity: newQuantity,
            avg_price: newAvgPrice,
          })
          .eq("user_id", authUser.id)
          .eq("stock_id", stockId);

        if (updateError) {
          console.error("Portfolio update error:", updateError);
          return NextResponse.json(
            { success: false, error: "포트폴리오 업데이트 실패" },
            { status: 500 }
          );
        }
      } else {
        const { error: insertError } = await supabaseAdmin
          .from("user_portfolio")
          .insert({
            user_id: authUser.id,
            stock_id: stockId,
            stock_name: stockName,
            ticker,
            quantity,
            avg_price: price,
            added_price: price,
          });

        if (insertError) {
          console.error("Portfolio insert error:", insertError);
          return NextResponse.json(
            { success: false, error: "포트폴리오 저장 실패" },
            { status: 500 }
          );
        }
      }

      const { error: coinError } = await supabaseAdmin
        .from("users")
        .update({ coins: userData.coins - totalCost })
        .eq("id", authUser.id);

      if (coinError) {
        console.error("Coin update error:", coinError);
        return NextResponse.json(
          { success: false, error: "코인 차감 실패" },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        data: {
          action: "buy",
          quantity,
          price,
          totalCost,
          newBalance: userData.coins - totalCost,
        },
      });
    }
    if (action === "sell") {
      const { data: existingPosition } = await supabaseAdmin
        .from("user_portfolio")
        .select("*")
        .eq("user_id", authUser.id)
        .eq("stock_id", stockId)
        .single();

      if (!existingPosition || existingPosition.quantity < quantity) {
        return NextResponse.json(
          {
            success: false,
            error: `보유 수량이 부족합니다. 보유: ${existingPosition?.quantity || 0}주`,
          },
          { status: 400 }
        );
      }

      const newQuantity = existingPosition.quantity - quantity;
      const profit = (price - existingPosition.avg_price) * quantity;

      if (newQuantity === 0) {
        const { error: deleteError } = await supabaseAdmin
          .from("user_portfolio")
          .delete()
          .eq("user_id", authUser.id)
          .eq("stock_id", stockId);

        if (deleteError) {
          console.error("Portfolio delete error:", deleteError);
          return NextResponse.json(
            { success: false, error: "포트폴리오 삭제 실패" },
            { status: 500 }
          );
        }
      } else {
        const { error: updateError } = await supabaseAdmin
          .from("user_portfolio")
          .update({ quantity: newQuantity })
          .eq("user_id", authUser.id)
          .eq("stock_id", stockId);

        if (updateError) {
          console.error("Portfolio update error:", updateError);
          return NextResponse.json(
            { success: false, error: "포트폴리오 업데이트 실패" },
            { status: 500 }
          );
        }
      }

      const sellProceeds = quantity * price;
      const { error: coinError } = await supabaseAdmin
        .from("users")
        .update({ coins: userData.coins + sellProceeds })
        .eq("id", authUser.id);

      if (coinError) {
        console.error("Coin update error:", coinError);
        return NextResponse.json(
          { success: false, error: "코인 증가 실패" },
          { status: 500 }
        );
      }

      return NextResponse.json({
        success: true,
        data: {
          action: "sell",
          quantity,
          price,
          totalProceeds: sellProceeds,
          profit,
          newBalance: userData.coins + sellProceeds,
        },
      });
    }

    return NextResponse.json(
      { success: false, error: "잘못된 액션입니다" },
      { status: 400 }
    );
  } catch (error) {
    console.error("Trading error:", error);
    return NextResponse.json(
      { success: false, error: "거래 처리 중 오류가 발생했습니다" },
      { status: 500 }
    );
  }
}
