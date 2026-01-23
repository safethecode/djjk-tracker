import { ImageResponse } from "next/og";

export const alt = "두쫀쿠 지수 - 종목 정보";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";
export const revalidate = 60;

const BASE_URL =
  process.env.NEXT_PUBLIC_BASE_URL || "https://djjk-web.vercel.app";

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let storeName = "종목";
  let ticker = "DJJK";
  let category = "기타";
  let currentPrice = 1000;
  let changePercent = 0;
  let rating = 0;

  try {
    const response = await fetch(`${BASE_URL}/api/trends`, {
      next: { revalidate: 60 },
    });
    const result = await response.json();

    if (result.success) {
      const stock = result.data.stocks.find((s: { id: string }) => s.id === id);

      if (stock) {
        storeName = stock.name;
        ticker = stock.ticker;
        category = getCategoryLabel(stock.category);
        currentPrice = stock.currentPrice;
        changePercent = stock.changePercent;
        rating = stock.avgRating || 0;
      }
    }
  } catch (error) {
    console.error("OG image error:", error);
  }

  const isPositive = changePercent >= 0;
  const priceColor = isPositive ? "#f04452" : "#3182f6";
  const priceChange = Math.abs((currentPrice * changePercent) / 100);

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        backgroundColor: "#0d0d0d",
        padding: "60px",
      }}
    >
      <div
        style={{ display: "flex", alignItems: "center", marginBottom: "40px" }}
      >
        <div
          style={{
            width: "72px",
            height: "72px",
            borderRadius: "16px",
            backgroundColor: "#1a1a1a",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginRight: "20px",
            border: "2px solid #2a2a2a",
          }}
        >
          <span style={{ fontSize: "32px", fontWeight: 700, color: "#f04452" }}>
            D
          </span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: "24px", fontWeight: 600, color: "#fff" }}>
            두쫀쿠 지수
          </span>
          <span style={{ fontSize: "16px", color: "#4e5968" }}>DJJK INDEX</span>
        </div>
      </div>

      <div style={{ display: "flex", flexDirection: "column", flex: 1 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            marginBottom: "16px",
          }}
        >
          <span style={{ fontSize: "56px", fontWeight: 700, color: "#fff" }}>
            {storeName}
          </span>
          <span
            style={{ fontSize: "28px", color: "#4e5968", marginLeft: "16px" }}
          >
            {ticker}
          </span>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            padding: "8px 20px",
            backgroundColor: "#1a1a1a",
            borderRadius: "24px",
            marginBottom: "48px",
            border: "1px solid #2a2a2a",
            alignSelf: "flex-start",
          }}
        >
          <span style={{ fontSize: "18px", color: "#8b95a1" }}>{category}</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: "72px", fontWeight: 700, color: "#fff" }}>
            {currentPrice.toLocaleString()}원
          </span>
          <div
            style={{ display: "flex", alignItems: "center", marginTop: "8px" }}
          >
            <span
              style={{ fontSize: "36px", fontWeight: 600, color: priceColor }}
            >
              {isPositive ? "+" : ""}
              {changePercent.toFixed(2)}%
            </span>
            <span
              style={{ fontSize: "24px", color: "#4e5968", marginLeft: "16px" }}
            >
              {isPositive ? "▲" : "▼"}{" "}
              {Math.round(priceChange).toLocaleString()}원
            </span>
          </div>
        </div>
      </div>

      <div style={{ display: "flex", alignItems: "center" }}>
        <span
          style={{ fontSize: "20px", color: "#f59f00", marginRight: "8px" }}
        >
          ★
        </span>
        <span style={{ fontSize: "20px", color: "#fff" }}>
          {rating.toFixed(1)}
        </span>
      </div>
    </div>,
    { width: 1200, height: 630 }
  );
}

function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    bluechip: "우량주",
    mid: "중형주",
    small: "소형주",
    theme: "테마주",
    etf: "ETF",
    cafe: "카페",
    bakery: "베이커리",
    dessert: "디저트",
    convenience: "편의점",
  };
  return labels[category] || "기타";
}
