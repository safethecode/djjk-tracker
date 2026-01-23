import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return NextResponse.json(
        { success: false, error: "로그인이 필요합니다" },
        { status: 401 }
      );
    }

    const token = authHeader.split(" ")[1];
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser(token);
    if (authError || !user) {
      return NextResponse.json(
        { success: false, error: "인증에 실패했습니다" },
        { status: 401 }
      );
    }

    const body = await request.json();
    const { predictionId, optionId, amount } = body;

    if (!(predictionId && optionId && amount) || amount <= 0) {
      return NextResponse.json(
        { success: false, error: "잘못된 요청입니다" },
        { status: 400 }
      );
    }

    const { data: prediction, error: predError } = await supabase
      .from("predictions")
      .select("*")
      .eq("id", predictionId)
      .single();

    if (predError || !prediction) {
      return NextResponse.json(
        { success: false, error: "예측 문항을 찾을 수 없습니다" },
        { status: 404 }
      );
    }

    if (prediction.status !== "active") {
      return NextResponse.json(
        { success: false, error: "마감된 예측입니다" },
        { status: 400 }
      );
    }

    if (new Date(prediction.end_date) < new Date()) {
      return NextResponse.json(
        { success: false, error: "베팅 마감 시간이 지났습니다" },
        { status: 400 }
      );
    }

    const { data: option, error: optError } = await supabase
      .from("prediction_options")
      .select("*")
      .eq("id", optionId)
      .eq("prediction_id", predictionId)
      .single();

    if (optError || !option) {
      return NextResponse.json(
        { success: false, error: "옵션을 찾을 수 없습니다" },
        { status: 404 }
      );
    }

    const { data: userData, error: userError } = await supabase
      .from("users")
      .select("coins")
      .eq("id", user.id)
      .single();

    if (userError || !userData) {
      return NextResponse.json(
        { success: false, error: "사용자 정보를 찾을 수 없습니다" },
        { status: 404 }
      );
    }

    if (userData.coins < amount) {
      return NextResponse.json(
        { success: false, error: "코인이 부족합니다" },
        { status: 400 }
      );
    }

    const { data: existingBet } = await supabase
      .from("user_predictions")
      .select("*")
      .eq("user_id", user.id)
      .eq("prediction_id", predictionId)
      .single();

    if (existingBet) {
      return NextResponse.json(
        { success: false, error: "이미 베팅한 예측입니다" },
        { status: 400 }
      );
    }

    const { error: coinError } = await supabase
      .from("users")
      .update({ coins: userData.coins - amount })
      .eq("id", user.id);

    if (coinError) {
      console.error("Coin deduction error:", coinError);
      return NextResponse.json(
        { success: false, error: "코인 차감에 실패했습니다" },
        { status: 500 }
      );
    }

    const { error: betError } = await supabase.from("user_predictions").insert({
      user_id: user.id,
      prediction_id: predictionId,
      option_id: optionId,
      bet_amount: amount,
      result: "pending",
    });

    if (betError) {
      await supabase
        .from("users")
        .update({ coins: userData.coins })
        .eq("id", user.id);

      console.error("Bet insert error:", betError);
      return NextResponse.json(
        { success: false, error: "베팅 저장에 실패했습니다" },
        { status: 500 }
      );
    }

    const { error: statsError } = await supabase
      .from("prediction_options")
      .update({
        bet_count: (option.bet_count || 0) + 1,
        total_amount: (option.total_amount || 0) + amount,
      })
      .eq("id", optionId);

    if (statsError) {
      console.error("Stats update error:", statsError);
    }

    const { data: updatedOption } = await supabase
      .from("prediction_options")
      .select("odds")
      .eq("id", optionId)
      .single();

    return NextResponse.json({
      success: true,
      data: {
        predictionId,
        optionId,
        amount,
        odds: updatedOption?.odds || option.odds,
        remainingCoins: userData.coins - amount,
      },
    });
  } catch (error) {
    console.error("Bet API error:", error);
    return NextResponse.json(
      { success: false, error: "베팅 처리 중 오류가 발생했습니다" },
      { status: 500 }
    );
  }
}
