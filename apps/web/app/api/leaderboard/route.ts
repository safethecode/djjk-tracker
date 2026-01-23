import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const now = new Date();
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
    const monthStartISO = monthStart.toISOString();

    const { data: predictions, error: predError } = await supabase
      .from("user_predictions")
      .select(`
        user_id,
        result,
        payout,
        bet_amount,
        created_at
      `)
      .in("result", ["win", "lose"])
      .gte("created_at", monthStartISO);

    if (predError) {
      console.error("Predictions fetch error:", predError);
      return NextResponse.json(
        { success: false, error: "Failed to fetch predictions" },
        { status: 500 }
      );
    }

    const userStats = new Map<
      string,
      {
        totalPredictions: number;
        wins: number;
        totalPayout: number;
        totalBet: number;
      }
    >();

    for (const pred of predictions || []) {
      const stats = userStats.get(pred.user_id) || {
        totalPredictions: 0,
        wins: 0,
        totalPayout: 0,
        totalBet: 0,
      };

      stats.totalPredictions += 1;
      stats.totalBet += pred.bet_amount || 0;

      if (pred.result === "win") {
        stats.wins += 1;
        stats.totalPayout += pred.payout || 0;
      }

      userStats.set(pred.user_id, stats);
    }

    const userIds = Array.from(userStats.keys());

    if (userIds.length === 0) {
      return NextResponse.json({
        success: true,
        data: [],
      });
    }

    const { data: users, error: userError } = await supabase
      .from("users")
      .select("id, nickname")
      .in("id", userIds);

    if (userError) {
      console.error("Users fetch error:", userError);
      return NextResponse.json(
        { success: false, error: "Failed to fetch users" },
        { status: 500 }
      );
    }

    const { data: badges } = await supabase
      .from("user_badges")
      .select("user_id, badge_id, badge_name, badge_icon")
      .in("user_id", userIds);

    const userBadges = new Map<
      string,
      Array<{ id: string; name: string; icon: string }>
    >();
    for (const badge of badges || []) {
      const list = userBadges.get(badge.user_id) || [];
      list.push({
        id: badge.badge_id,
        name: badge.badge_name,
        icon: badge.badge_icon,
      });
      userBadges.set(badge.user_id, list);
    }

    const leaderboard = (users || []).map((user) => {
      const stats = userStats.get(user.id)!;
      const accuracy =
        stats.totalPredictions > 0
          ? (stats.wins / stats.totalPredictions) * 100
          : 0;

      const netProfit = stats.totalPayout - stats.totalBet;
      const score = Math.max(0, netProfit + stats.wins * 50);

      return {
        userId: user.id,
        nickname: user.nickname,
        score,
        correctPredictions: stats.wins,
        totalPredictions: stats.totalPredictions,
        accuracy: Math.round(accuracy * 10) / 10,
        totalPayout: stats.totalPayout,
        badges: userBadges.get(user.id) || [],
      };
    });

    leaderboard.sort((a, b) => b.score - a.score);
    const rankedLeaderboard = leaderboard.map((entry, index) => ({
      ...entry,
      rank: index + 1,
    }));

    const hasResolvedPredictions = (predictions || []).length > 0;

    return NextResponse.json({
      success: true,
      data: rankedLeaderboard.slice(0, 50),
      hasResults: hasResolvedPredictions,
    });
  } catch (error) {
    console.error("Leaderboard API error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
