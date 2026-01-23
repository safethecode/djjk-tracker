import { createClient } from "@supabase/supabase-js";
import { type NextRequest, NextResponse } from "next/server";
import {
  determineStockTrait,
  initializeStockState,
  runMarketTick,
  updateMarketState,
} from "@/lib/market/price-engine";
import type { MarketState, StockState, StockTrait } from "@/lib/market/types";

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get("authorization");
  const cronSecret = process.env.CRON_SECRET;

  if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const supabase = createClient(supabaseUrl, supabaseServiceKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    const { data: stores, error: storesError } = await supabase
      .from("stores")
      .select("id, name, avg_price, rating")
      .order("review_count", { ascending: false })
      .limit(50);

    if (storesError || !stores || stores.length === 0) {
      console.log("No stores found, using seed data");
      return NextResponse.json({
        success: true,
        message: "No stores to process",
      });
    }

    const { data: currentPrices } = await supabase
      .from("stock_prices")
      .select("*")
      .in(
        "stock_id",
        stores.map((s) => s.id)
      );

    const priceMap = new Map((currentPrices || []).map((p) => [p.stock_id, p]));

    const { data: marketData } = await supabase
      .from("market_state")
      .select("*")
      .single();

    const seed = Date.now();
    const stockStates: StockState[] = stores.map((store) => {
      const existing = priceMap.get(store.id);
      if (existing) {
        const trait = (existing.trait as StockTrait) || determineStockTrait(store.id, seed);
        return {
          id: store.id,
          currentPrice: existing.current_price,
          previousPrice: existing.previous_price || existing.current_price,
          dayOpen: existing.day_open || existing.current_price,
          dayHigh: existing.day_high || existing.current_price,
          dayLow: existing.day_low || existing.current_price,
          volume: existing.volume || 0,
          buyOrders: existing.buy_orders || 0,
          sellOrders: existing.sell_orders || 0,
          momentum: existing.momentum || 0,
          volatility: existing.volatility || 0.5,
          lastTick: existing.last_tick
            ? new Date(existing.last_tick).getTime()
            : Date.now(),
          trait,
          streakCount: existing.streak_count || 0,
          activeEvent: existing.active_event || null,
        };
      }
      const basePrice = Math.round((store.avg_price || 5000) / 10);
      return initializeStockState(store.id, basePrice, seed);
    });

    const marketState: MarketState = marketData
      ? {
          sentiment: marketData.sentiment || "neutral",
          volatility: marketData.volatility || 0.5,
          trendStrength: marketData.trend_strength || 0,
          momentum: marketData.momentum || 0,
          volume24h: marketData.volume_24h || 0,
          lastUpdate: marketData.last_update
            ? new Date(marketData.last_update).getTime()
            : Date.now(),
        }
      : updateMarketState(null, stockStates, 0, 50);

    const { updatedStocks, ticks, allOrders, updatedMarket } =
      await runMarketTick(stockStates, marketState, 0, 50);

    for (const stock of updatedStocks) {
      await supabase.from("stock_prices").upsert(
        {
          stock_id: stock.id,
          current_price: stock.currentPrice,
          previous_price: stock.previousPrice,
          day_open: stock.dayOpen,
          day_high: stock.dayHigh,
          day_low: stock.dayLow,
          volume: stock.volume,
          buy_orders: stock.buyOrders,
          sell_orders: stock.sellOrders,
          momentum: stock.momentum,
          volatility: stock.volatility,
          last_tick: new Date(stock.lastTick).toISOString(),
          trait: stock.trait,
          streak_count: stock.streakCount,
          active_event: stock.activeEvent,
        },
        { onConflict: "stock_id" }
      );
    }

    const tickRecords = ticks.map((tick) => ({
      stock_id: tick.stockId,
      price: tick.price,
      previous_price: tick.previousPrice,
      change_percent: tick.changePercent,
      volume: tick.volume,
      buy_pressure: tick.buyPressure,
      sell_pressure: tick.sellPressure,
      time_interval: tick.interval,
      recorded_at: new Date(tick.timestamp).toISOString(),
    }));

    if (tickRecords.length > 0) {
      await supabase.from("price_history").insert(tickRecords);
    }

    await supabase.from("market_state").upsert(
      {
        id: "global",
        sentiment: updatedMarket.sentiment,
        volatility: updatedMarket.volatility,
        trend_strength: updatedMarket.trendStrength,
        momentum: updatedMarket.momentum,
        volume_24h: updatedMarket.volume24h,
        last_update: new Date(updatedMarket.lastUpdate).toISOString(),
      },
      { onConflict: "id" }
    );

    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();
    await supabase
      .from("price_history")
      .delete()
      .eq("interval", "1M")
      .lt("timestamp", oneDayAgo);

    console.log(
      `Market tick completed: ${updatedStocks.length} stocks, ${allOrders.length} orders`
    );

    return NextResponse.json({
      success: true,
      data: {
        stocksUpdated: updatedStocks.length,
        ordersProcessed: allOrders.length,
        marketSentiment: updatedMarket.sentiment,
        timestamp: new Date().toISOString(),
      },
    });
  } catch (error) {
    console.error("Market tick error:", error);
    return NextResponse.json(
      { success: false, error: "Market tick failed" },
      { status: 500 }
    );
  }
}

export async function POST(request: NextRequest) {
  return GET(request);
}
