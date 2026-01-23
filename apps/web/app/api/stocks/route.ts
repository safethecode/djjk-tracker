import { NextResponse } from "next/server";
import { STOCKS } from "@/lib/constants";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const category = searchParams.get("category");
  const sortBy = searchParams.get("sortBy") || "change";
  const limit = Number.parseInt(searchParams.get("limit") || "10", 10);

  let stocks = [...STOCKS];

  stocks = stocks.map((stock) => {
    const priceNoise = (Math.random() - 0.5) * stock.currentPrice * 0.02;
    const newPrice = Math.round(stock.currentPrice + priceNoise);
    const newChangePercent =
      ((newPrice - stock.previousPrice) / stock.previousPrice) * 100;

    return {
      ...stock,
      currentPrice: newPrice,
      changePercent: Math.round(newChangePercent * 100) / 100,
      volume: stock.volume + Math.floor(Math.random() * 100),
      buyVotes: stock.buyVotes + Math.floor(Math.random() * 10),
      sellVotes: stock.sellVotes + Math.floor(Math.random() * 5),
    };
  });

  if (category && category !== "all") {
    stocks = stocks.filter((s) => s.category === category);
  }

  switch (sortBy) {
    case "change":
      stocks.sort((a, b) => b.changePercent - a.changePercent);
      break;
    case "volume":
      stocks.sort((a, b) => b.volume - a.volume);
      break;
    case "rating":
      stocks.sort((a, b) => b.avgRating - a.avgRating);
      break;
    default:
      stocks.sort((a, b) => b.changePercent - a.changePercent);
  }

  stocks = stocks.slice(0, limit);

  return NextResponse.json({
    success: true,
    data: {
      stocks,
      total: STOCKS.length,
      timestamp: Date.now(),
    },
  });
}
