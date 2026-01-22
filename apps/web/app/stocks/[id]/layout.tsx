import { Metadata } from 'next';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

function generateTicker(name: string): string {
  let ticker = '';
  for (const char of name) {
    if (/[A-Z]/.test(char)) {
      ticker += char;
    } else if (/[가-힣]/.test(char)) {
      const code = char.charCodeAt(0) - 0xAC00;
      const cho = Math.floor(code / 588);
      const choList = ['G', 'K', 'N', 'D', 'T', 'R', 'M', 'B', 'P', 'S', 'S', 'A', 'J', 'C', 'K', 'T', 'P', 'H'];
      ticker += choList[cho] || '';
    }
    if (ticker.length >= 4) break;
  }
  return ticker.slice(0, 4).toUpperCase() || 'DJJK';
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;

  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    const [storeResult, priceResult] = await Promise.all([
      supabase.from('stores').select('name, avg_price').eq('id', id).single(),
      supabase.from('stock_prices').select('current_price, previous_price, day_open').eq('stock_id', id).single(),
    ]);

    const store = storeResult.data;
    const priceData = priceResult.data;

    if (!store) {
      return {
        title: '종목을 찾을 수 없습니다 | 두쫀쿠 지수',
      };
    }

    const name = store.name;
    const ticker = generateTicker(name);
    const basePrice = Math.round((store.avg_price || 5000) / 10);
    const currentPrice = priceData?.current_price || basePrice;
    const previousPrice = priceData?.previous_price || priceData?.day_open || currentPrice;
    const changePercent = previousPrice > 0
      ? ((currentPrice - previousPrice) / previousPrice) * 100
      : 0;
    const isPositive = changePercent >= 0;

    const title = `${name} (${ticker}) ${currentPrice.toLocaleString()}원 ${isPositive ? '+' : ''}${changePercent.toFixed(2)}%`;
    const description = `${name}의 실시간 시세와 차트를 확인하세요. 현재가 ${currentPrice.toLocaleString()}원, 등락률 ${isPositive ? '+' : ''}${changePercent.toFixed(2)}%`;

    return {
      title: `${title} | 두쫀쿠 지수`,
      description,
      openGraph: {
        title,
        description,
        type: 'website',
        siteName: '두쫀쿠 지수 DJJK',
      },
      twitter: {
        card: 'summary_large_image',
        title,
        description,
      },
    };
  } catch {
    return {
      title: '종목 상세 | 두쫀쿠 지수',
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
