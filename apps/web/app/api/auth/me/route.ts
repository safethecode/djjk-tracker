import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export async function GET(request: NextRequest) {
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
      global: {
        headers: { Authorization: `Bearer ${token}` },
      },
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

    const { data: userData, error: userError } = await supabaseAdmin
      .from("users")
      .select("*")
      .eq("id", authUser.id)
      .single();

    if (userError || !userData) {
      return NextResponse.json(
        { success: false, error: "유저 정보를 찾을 수 없습니다" },
        { status: 404 }
      );
    }

    const [badgesRes, predictionsRes, portfolioRes] = await Promise.all([
      supabaseAdmin.from("user_badges").select("*").eq("user_id", authUser.id),
      supabaseAdmin
        .from("user_predictions")
        .select("*")
        .eq("user_id", authUser.id),
      supabaseAdmin
        .from("user_portfolio")
        .select("*")
        .eq("user_id", authUser.id),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        id: userData.id,
        phone: userData.phone,
        nickname: userData.nickname,
        coins: userData.coins,
        createdAt: new Date(userData.created_at).getTime(),
        badges: (badgesRes.data || []).map((b) => ({
          id: b.badge_id,
          name: b.badge_name,
          icon: b.badge_icon,
          earnedAt: new Date(b.earned_at).getTime(),
        })),
        predictions: (predictionsRes.data || []).map((p) => ({
          predictionId: p.prediction_id,
          optionId: p.option_id,
          betAmount: p.bet_amount,
          createdAt: new Date(p.created_at).getTime(),
          result: p.result,
          payout: p.payout,
        })),
        portfolio: (portfolioRes.data || []).map((p) => ({
          stockId: p.stock_id,
          stockName: p.stock_name,
          ticker: p.ticker,
          quantity: p.quantity || 1,
          avgPrice: p.avg_price || p.added_price || 0,
          addedAt: new Date(p.added_at).getTime(),
          currentPrice: p.avg_price || p.added_price || 0,
          totalValue: (p.quantity || 1) * (p.avg_price || p.added_price || 0),
          totalCost: (p.quantity || 1) * (p.avg_price || p.added_price || 0),
          returnPercent: 0,
          returnAmount: 0,
        })),
      },
    });
  } catch (error) {
    console.error("Get user error:", error);
    return NextResponse.json(
      { success: false, error: "서버 오류가 발생했습니다" },
      { status: 500 }
    );
  }
}

export async function PATCH(request: NextRequest) {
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
      global: {
        headers: { Authorization: `Bearer ${token}` },
      },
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
    const updateData: Record<string, unknown> = {};

    if (body.nickname) {
      updateData.nickname = body.nickname;
    }
    if (typeof body.coins === "number") {
      updateData.coins = body.coins;
    }
    if (typeof body.coinsAdd === "number") {
      const { data: currentUser } = await supabaseAdmin
        .from("users")
        .select("coins")
        .eq("id", authUser.id)
        .single();

      if (currentUser) {
        const newCoins = Math.max(0, currentUser.coins + body.coinsAdd);
        updateData.coins = newCoins;
        console.log(
          `Updating coins: ${currentUser.coins} + ${body.coinsAdd} = ${newCoins}`
        );
      }
    }

    if (Object.keys(updateData).length === 0) {
      return NextResponse.json(
        { success: false, error: "업데이트할 데이터가 없습니다" },
        { status: 400 }
      );
    }

    const { data: updatedUser, error: updateError } = await supabaseAdmin
      .from("users")
      .update(updateData)
      .eq("id", authUser.id)
      .select()
      .single();

    if (updateError) {
      console.error("Update error:", updateError);
      return NextResponse.json(
        { success: false, error: "업데이트에 실패했습니다" },
        { status: 500 }
      );
    }

    return NextResponse.json({
      success: true,
      data: { coins: updatedUser.coins },
    });
  } catch (error) {
    console.error("Update user error:", error);
    return NextResponse.json(
      { success: false, error: "서버 오류가 발생했습니다" },
      { status: 500 }
    );
  }
}
