import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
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

    const { data: bets, error } = await supabase
      .from("user_predictions")
      .select(`
        *,
        prediction:predictions(*),
        option:prediction_options(*)
      `)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("My bets fetch error:", error);
      return NextResponse.json(
        { success: false, error: "Failed to fetch bets" },
        { status: 500 }
      );
    }

    const formattedBets = (bets || []).map((bet) => ({
      id: bet.id,
      predictionId: bet.prediction_id,
      optionId: bet.option_id,
      amount: bet.bet_amount,
      result: bet.result,
      payout: bet.payout,
      createdAt: new Date(bet.created_at).getTime(),
      prediction: bet.prediction
        ? {
            question: bet.prediction.question,
            status: bet.prediction.status,
            endDate: new Date(bet.prediction.end_date).getTime(),
          }
        : null,
      option: bet.option
        ? {
            text: bet.option.option_text,
            odds: Number.parseFloat(String(bet.option.odds)) || 2.0,
          }
        : null,
    }));

    return NextResponse.json({
      success: true,
      data: formattedBets,
    });
  } catch (error) {
    console.error("My bets API error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
