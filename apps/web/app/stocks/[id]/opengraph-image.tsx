import { ImageResponse } from 'next/og';
import { createClient } from '@supabase/supabase-js';

export const alt = '두쫀쿠 지수 - 종목 정보';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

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

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  let storeName = '종목';
  let ticker = 'DJJK';
  let category = '기타';
  let currentPrice = 1000;
  let changePercent = 0;
  let rating = 0;
  let reviewCount = 0;

  try {
    const supabase = createClient(supabaseUrl, supabaseAnonKey);

    const [storeResult, priceResult] = await Promise.all([
      supabase.from('stores').select('name, category, rating, review_count, avg_price').eq('id', id).single(),
      supabase.from('stock_prices').select('current_price, previous_price, day_open').eq('stock_id', id).single(),
    ]);

    if (storeResult.data) {
      storeName = storeResult.data.name;
      ticker = generateTicker(storeName);
      category = getCategoryLabel(storeResult.data.category);
      rating = storeResult.data.rating || 0;
      reviewCount = storeResult.data.review_count || 0;

      const basePrice = Math.round((storeResult.data.avg_price || 5000) / 10);
      currentPrice = priceResult.data?.current_price || basePrice;
      const previousPrice = priceResult.data?.previous_price || priceResult.data?.day_open || currentPrice;
      changePercent = previousPrice > 0 ? ((currentPrice - previousPrice) / previousPrice) * 100 : 0;
    }
  } catch (error) {
    console.error('OG image error:', error);
  }

  const isPositive = changePercent >= 0;
  const priceColor = isPositive ? '#f04452' : '#3182f6';
  const priceChange = Math.abs(currentPrice * changePercent / 100);

  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#0d0d0d',
          padding: '60px',
        }}
      >
        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', marginBottom: '40px' }}>
          <div
            style={{
              width: '72px',
              height: '72px',
              borderRadius: '16px',
              backgroundColor: '#1a1a1a',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: '20px',
              border: '2px solid #2a2a2a',
            }}
          >
            <span style={{ fontSize: '32px', fontWeight: 700, color: '#f04452' }}>D</span>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '24px', fontWeight: 600, color: '#fff' }}>두쫀쿠 지수</span>
            <span style={{ fontSize: '16px', color: '#4e5968' }}>DJJK INDEX</span>
          </div>
        </div>

        {/* Stock Info */}
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', marginBottom: '16px' }}>
            <span style={{ fontSize: '56px', fontWeight: 700, color: '#fff' }}>{storeName}</span>
            <span style={{ fontSize: '28px', color: '#4e5968', marginLeft: '16px' }}>{ticker}</span>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              padding: '8px 20px',
              backgroundColor: '#1a1a1a',
              borderRadius: '24px',
              marginBottom: '48px',
              border: '1px solid #2a2a2a',
              alignSelf: 'flex-start',
            }}
          >
            <span style={{ fontSize: '18px', color: '#8b95a1' }}>{category}</span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column' }}>
            <span style={{ fontSize: '72px', fontWeight: 700, color: '#fff' }}>
              {currentPrice.toLocaleString()}원
            </span>
            <div style={{ display: 'flex', alignItems: 'center', marginTop: '8px' }}>
              <span style={{ fontSize: '36px', fontWeight: 600, color: priceColor }}>
                {isPositive ? '+' : ''}{changePercent.toFixed(2)}%
              </span>
              <span style={{ fontSize: '24px', color: '#4e5968', marginLeft: '16px' }}>
                {isPositive ? '▲' : '▼'} {Math.round(priceChange).toLocaleString()}원
              </span>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '48px' }}>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <span style={{ fontSize: '20px', color: '#f59f00', marginRight: '8px' }}>★</span>
            <span style={{ fontSize: '20px', color: '#fff' }}>{rating.toFixed(1)}</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center' }}>
            <span style={{ fontSize: '16px', color: '#4e5968', marginRight: '8px' }}>리뷰</span>
            <span style={{ fontSize: '20px', color: '#fff' }}>{reviewCount.toLocaleString()}개</span>
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 }
  );
}
