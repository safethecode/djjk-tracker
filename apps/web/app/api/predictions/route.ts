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

    const { data: predictions, error } = await supabase
      .from("predictions")
      .select(`
        *,
        options:prediction_options(*)
      `)
      .in("status", ["active", "closed"])
      .order("end_date", { ascending: true });

    if (error) {
      console.error("Predictions fetch error:", error);
      return NextResponse.json(
        { success: false, error: "Failed to fetch predictions" },
        { status: 500 }
      );
    }

    const formattedPredictions = (predictions || []).map((pred) => ({
      id: pred.id,
      question: pred.question,
      description: pred.description,
      category: pred.category,
      status: pred.status,
      endDate: new Date(pred.end_date).getTime(),
      totalPool: pred.total_pool || 0,
      options: (pred.options || []).map(
        (opt: {
          id: string;
          option_text: string;
          odds: number;
          bet_count: number;
          total_amount: number;
        }) => ({
          id: opt.id,
          text: opt.option_text,
          odds: Number.parseFloat(String(opt.odds)) || 2.0,
          participants: opt.bet_count || 0,
          totalAmount: opt.total_amount || 0,
        })
      ),
      totalParticipants: (pred.options || []).reduce(
        (sum: number, opt: { bet_count: number }) => sum + (opt.bet_count || 0),
        0
      ),
    }));

    return NextResponse.json({
      success: true,
      data: formattedPredictions,
    });
  } catch (error) {
    console.error("Predictions API error:", error);
    return NextResponse.json(
      { success: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}
