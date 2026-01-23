import type { Metadata } from "next";

const BASE_URL =
  process.env.NEXT_PUBLIC_BASE_URL || "https://djjk-web.vercel.app";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;

  try {
    const response = await fetch(`${BASE_URL}/api/trends`, {
      next: { revalidate: 60 },
    });
    const result = await response.json();

    if (!result.success) {
      return { title: "종목 상세 | 두쫀쿠 지수" };
    }

    const stock = result.data.stocks.find((s: { id: string }) => s.id === id);

    if (!stock) {
      return { title: "종목을 찾을 수 없습니다 | 두쫀쿠 지수" };
    }

    const { name, ticker, currentPrice, changePercent } = stock;
    const isPositive = changePercent >= 0;

    const title = `${name} (${ticker}) ${currentPrice.toLocaleString()}원 ${isPositive ? "+" : ""}${changePercent.toFixed(2)}%`;
    const description = `${name}의 실시간 시세와 차트를 확인하세요. 현재가 ${currentPrice.toLocaleString()}원, 등락률 ${isPositive ? "+" : ""}${changePercent.toFixed(2)}%`;

    return {
      title: `${title} | 두쫀쿠 지수`,
      description,
      openGraph: {
        title,
        description,
        type: "website",
        siteName: "두쫀쿠 지수 DJJK",
      },
      twitter: {
        card: "summary_large_image",
        title,
        description,
      },
    };
  } catch {
    return {
      title: "종목 상세 | 두쫀쿠 지수",
    };
  }
}

export default function StockDetailLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
