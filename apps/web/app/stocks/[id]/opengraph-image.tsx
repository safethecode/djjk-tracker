import { ImageResponse } from 'next/og';
import { createClient } from '@supabase/supabase-js';

export const runtime = 'edge';
export const alt = '두쫀쿠 지수 - 종목 정보';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

interface StockData {
  id: string;
  name: string;
  category: string;
  rating: number;
  review_count: number;
  avg_price: number;
}

interface PriceData {
  current_price: number;
  previous_price: number;
  day_open: number;
  day_high: number;
  day_low: number;
}

interface PriceHistory {
  price: number;
  recorded_at: string;
}

function generateTicker(name: string): string {
  const consonants: Record<string, string> = {
    '가': 'G', '나': 'N', '다': 'D', '라': 'R', '마': 'M',
    '바': 'B', '사': 'S', '아': 'A', '자': 'J', '차': 'C',
    '카': 'K', '타': 'T', '파': 'P', '하': 'H',
  };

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

function getCategoryLabel(category: string): string {
  const labels: Record<string, string> = {
    bluechip: '우량주',
    mid: '중형주',
    small: '소형주',
    theme: '테마주',
    etf: 'ETF',
    cafe: '카페',
    bakery: '베이커리',
    dessert: '디저트',
    convenience: '편의점',
  };
  return labels[category] || '기타';
}

function createChartPath(prices: number[], width: number, height: number): string {
  if (prices.length < 2) return '';

  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const range = maxPrice - minPrice || 1;

  const padding = 20;
  const chartWidth = width - padding * 2;
  const chartHeight = height - padding * 2;

  const points = prices.map((price, i) => {
    const x = padding + (i / (prices.length - 1)) * chartWidth;
    const y = padding + chartHeight - ((price - minPrice) / range) * chartHeight;
    return `${x},${y}`;
  });

  return `M ${points.join(' L ')}`;
}

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const supabase = createClient(supabaseUrl, supabaseAnonKey);

  const [storeResult, priceResult, historyResult] = await Promise.all([
    supabase.from('stores').select('*').eq('id', id).single(),
    supabase.from('stock_prices').select('*').eq('stock_id', id).single(),
    supabase
      .from('price_history')
      .select('price, recorded_at')
      .eq('stock_id', id)
      .eq('time_interval', '1M')
      .order('recorded_at', { ascending: true })
      .limit(60),
  ]);

  const store: StockData | null = storeResult.data;
  const priceData: PriceData | null = priceResult.data;
  const priceHistory: PriceHistory[] = historyResult.data || [];

  if (!store) {
    return new ImageResponse(
      (
        <div
          style={{
            width: '100%',
            height: '100%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#0d0d0d',
            color: '#8b95a1',
            fontSize: 32,
          }}
        >
          종목을 찾을 수 없습니다
        </div>
      ),
      { ...size }
    );
  }

  const name = store.name;
  const ticker = generateTicker(name);
  const category = getCategoryLabel(store.category);

  const basePrice = Math.round((store.avg_price || 5000) / 10);
  const currentPrice = priceData?.current_price || basePrice;
  const previousPrice = priceData?.previous_price || priceData?.day_open || currentPrice;
  const changePercent = previousPrice > 0
    ? ((currentPrice - previousPrice) / previousPrice) * 100
    : 0;
  const isPositive = changePercent >= 0;

  const prices = priceHistory.length > 0
    ? priceHistory.map(h => h.price)
    : [currentPrice * 0.98, currentPrice * 0.99, currentPrice, currentPrice * 1.01, currentPrice];

  const chartPath = createChartPath(prices, 500, 200);
  const chartColor = isPositive ? '#f04452' : '#3182f6';

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#0d0d0d',
          padding: 60,
          fontFamily: 'system-ui, -apple-system, sans-serif',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: 40 }}>
          <div
            style={{
              width: 80,
              height: 80,
              borderRadius: 20,
              backgroundColor: '#1a1a1a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: 24,
              border: '2px solid #2a2a2a',
            }}
          >
            <span style={{ fontSize: 36, color: '#f04452' }}>D</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: 20, color: '#8b95a1', marginBottom: 4 }}>두쫀쿠 지수</span>
            <span style={{ fontSize: 16, color: '#4e5968' }}>DJJK INDEX</span>
          </div>
        </div>

        {/* Main Content */}
        <div style={{ display: 'flex', flex: 1, gap: 60 }}>
          {/* Left: Stock Info */}
          <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 16 }}>
              <span style={{ fontSize: 48, fontWeight: 700, color: '#fff' }}>{name}</span>
              <span style={{ fontSize: 24, color: '#4e5968' }}>{ticker}</span>
            </div>

            <span
              style={{
                fontSize: 18,
                color: '#8b95a1',
                backgroundColor: '#1a1a1a',
                padding: '8px 16px',
                borderRadius: 20,
                marginBottom: 40,
                alignSelf: 'flex-start',
                border: '1px solid #2a2a2a',
              }}
            >
              {category}
            </span>

            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              <span style={{ fontSize: 64, fontWeight: 700, color: '#fff' }}>
                {currentPrice.toLocaleString()}원
              </span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span
                  style={{
                    fontSize: 32,
                    fontWeight: 600,
                    color: chartColor,
                  }}
                >
                  {isPositive ? '+' : ''}{changePercent.toFixed(2)}%
                </span>
                <span style={{ fontSize: 24, color: '#4e5968' }}>
                  {isPositive ? '▲' : '▼'} {Math.abs(currentPrice - previousPrice).toLocaleString()}원
                </span>
              </div>
            </div>

            <div style={{ display: 'flex', gap: 32, marginTop: 'auto' }}>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: 14, color: '#4e5968' }}>평점</span>
                <span style={{ fontSize: 20, color: '#f59f00' }}>★ {(store.rating || 0).toFixed(1)}</span>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                <span style={{ fontSize: 14, color: '#4e5968' }}>리뷰</span>
                <span style={{ fontSize: 20, color: '#fff' }}>{(store.review_count || 0).toLocaleString()}개</span>
              </div>
            </div>
          </div>

          {/* Right: Chart */}
          <div
            style={{
              width: 500,
              height: 280,
              backgroundColor: '#1a1a1a',
              borderRadius: 24,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              border: '1px solid #2a2a2a',
              position: 'relative',
              overflow: 'hidden',
            }}
          >
            <svg width="500" height="200" style={{ position: 'absolute' }}>
              <defs>
                <linearGradient id="chartGradient" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={chartColor} stopOpacity="0.3" />
                  <stop offset="100%" stopColor={chartColor} stopOpacity="0" />
                </linearGradient>
              </defs>
              {chartPath && (
                <>
                  <path
                    d={`${chartPath} L 480,180 L 20,180 Z`}
                    fill="url(#chartGradient)"
                  />
                  <path
                    d={chartPath}
                    fill="none"
                    stroke={chartColor}
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </>
              )}
            </svg>
          </div>
        </div>
      </div>
    ),
    { ...size }
  );
}
