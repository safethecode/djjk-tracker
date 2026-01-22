-- =====================================================
-- DJJK (두쫀쿠 지수) Supabase Schema
-- =====================================================

-- Enable extensions
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pg_trgm"; -- 한글 검색용

-- =====================================================
-- 1. stores: 매장 정보
-- =====================================================
CREATE TABLE IF NOT EXISTS stores (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  -- 기본 정보
  name VARCHAR(200) NOT NULL,
  category VARCHAR(50) NOT NULL, -- bakery, cafe, convenience, popup, mart, online, blood_donation
  sub_category VARCHAR(50), -- CU, GS25, 7-Eleven, Emart24 등

  -- 위치 정보
  address TEXT NOT NULL,
  address_detail TEXT,
  lat DECIMAL(10, 7),
  lng DECIMAL(10, 7),
  region_1 VARCHAR(50), -- 시/도
  region_2 VARCHAR(50), -- 구/군
  region_3 VARCHAR(50), -- 동/읍/면

  -- 연락처
  phone VARCHAR(20),
  website TEXT,

  -- 운영 정보
  operating_hours JSONB, -- { weekday: { open, close }, weekend: { open, close } }
  is_open BOOLEAN DEFAULT true,

  -- 상품 정보
  products TEXT[], -- 판매 상품 목록
  avg_price INTEGER DEFAULT 0,

  -- 평점
  rating DECIMAL(2, 1) DEFAULT 0,
  review_count INTEGER DEFAULT 0,

  -- 메타 정보
  verified BOOLEAN DEFAULT false,
  source VARCHAR(50) NOT NULL, -- kakao, naver, manual, community, crawl
  external_id VARCHAR(100), -- 외부 API ID
  external_url TEXT,

  -- 이미지
  image_url TEXT,
  thumbnail_url TEXT,

  -- 타임스탬프
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  last_crawled_at TIMESTAMPTZ,

  -- 유니크 제약
  UNIQUE(source, external_id)
);

-- 인덱스
CREATE INDEX idx_stores_category ON stores(category);
CREATE INDEX idx_stores_location ON stores(lat, lng);
CREATE INDEX idx_stores_region ON stores(region_1, region_2);
CREATE INDEX idx_stores_rating ON stores(rating DESC);
CREATE INDEX idx_stores_name_trgm ON stores USING gin(name gin_trgm_ops);
CREATE INDEX idx_stores_verified ON stores(verified);
CREATE INDEX idx_stores_updated ON stores(updated_at DESC);

-- =====================================================
-- 2. inventory: 실시간 재고/품절 현황
-- =====================================================
CREATE TABLE IF NOT EXISTS inventory (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,

  status VARCHAR(20) NOT NULL DEFAULT 'unknown', -- available, low_stock, sold_out, unknown
  wait_time INTEGER, -- 분 단위
  stock_level INTEGER, -- 0-100 퍼센트

  -- 신뢰도
  confidence INTEGER DEFAULT 50, -- 0-100
  source VARCHAR(50) NOT NULL, -- system, user, crawl

  -- 제보 정보
  report_count INTEGER DEFAULT 0,
  last_reported_at TIMESTAMPTZ,
  reported_by UUID, -- user_id if user reported

  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),

  UNIQUE(store_id)
);

CREATE INDEX idx_inventory_store ON inventory(store_id);
CREATE INDEX idx_inventory_status ON inventory(status);
CREATE INDEX idx_inventory_updated ON inventory(updated_at DESC);

-- =====================================================
-- 3. price_history: 가격 히스토리 (주가 차트용)
-- =====================================================
CREATE TABLE IF NOT EXISTS price_history (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  store_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,

  price INTEGER NOT NULL,
  volume INTEGER DEFAULT 0, -- 거래량 (리뷰 수 기반)

  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_price_history_store ON price_history(store_id);
CREATE INDEX idx_price_history_date ON price_history(recorded_at DESC);

-- =====================================================
-- 4. trends_cache: 트렌드 데이터 캐시
-- =====================================================
CREATE TABLE IF NOT EXISTS trends_cache (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  keyword VARCHAR(100) NOT NULL,
  current_interest INTEGER DEFAULT 0,
  previous_interest INTEGER DEFAULT 0,
  change_percent DECIMAL(6, 2) DEFAULT 0,

  history JSONB, -- [{ date, value }]

  period VARCHAR(10) DEFAULT '1M', -- 1D, 1W, 1M

  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '1 hour',

  UNIQUE(keyword, period)
);

CREATE INDEX idx_trends_keyword ON trends_cache(keyword);
CREATE INDEX idx_trends_expires ON trends_cache(expires_at);

-- =====================================================
-- 5. news_cache: 뉴스 캐시
-- =====================================================
CREATE TABLE IF NOT EXISTS news_cache (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  title TEXT NOT NULL,
  description TEXT,
  link TEXT NOT NULL,
  pub_date TIMESTAMPTZ,

  sentiment VARCHAR(20) DEFAULT 'neutral', -- bullish, bearish, neutral

  source VARCHAR(50), -- naver, google, etc

  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '6 hours',

  UNIQUE(link)
);

CREATE INDEX idx_news_sentiment ON news_cache(sentiment);
CREATE INDEX idx_news_date ON news_cache(pub_date DESC);

-- =====================================================
-- 6. user_reports: 사용자 제보
-- =====================================================
CREATE TABLE IF NOT EXISTS user_reports (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  store_id UUID REFERENCES stores(id) ON DELETE SET NULL,

  -- 신규 매장 제보용
  store_name VARCHAR(200),
  store_address TEXT,
  store_lat DECIMAL(10, 7),
  store_lng DECIMAL(10, 7),

  -- 재고 제보
  status VARCHAR(20), -- available, low_stock, sold_out
  wait_time INTEGER,

  -- 메타
  report_type VARCHAR(50) NOT NULL, -- new_store, inventory, correction
  notes TEXT,

  -- 제보자 정보 (익명 가능)
  reporter_ip VARCHAR(45),
  reporter_session VARCHAR(100),

  verified BOOLEAN DEFAULT false,
  processed BOOLEAN DEFAULT false,

  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_reports_store ON user_reports(store_id);
CREATE INDEX idx_reports_type ON user_reports(report_type);
CREATE INDEX idx_reports_processed ON user_reports(processed);

-- =====================================================
-- 7. crawl_jobs: 크롤링 작업 로그
-- =====================================================
CREATE TABLE IF NOT EXISTS crawl_jobs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  job_type VARCHAR(50) NOT NULL, -- naver_place, kakao_place, blog_scrape
  keyword VARCHAR(100),
  region VARCHAR(100),

  status VARCHAR(20) DEFAULT 'pending', -- pending, running, completed, failed

  stores_found INTEGER DEFAULT 0,
  stores_added INTEGER DEFAULT 0,
  stores_updated INTEGER DEFAULT 0,

  error_message TEXT,

  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_crawl_status ON crawl_jobs(status);
CREATE INDEX idx_crawl_type ON crawl_jobs(job_type);

-- =====================================================
-- 8. metrics_cache: 메트릭 캐시 (안정적인 데이터 유지)
-- =====================================================
CREATE TABLE IF NOT EXISTS metrics_cache (
  id VARCHAR(50) PRIMARY KEY DEFAULT 'global',

  sold_out_rate INTEGER DEFAULT 0,
  wait_time INTEGER DEFAULT 0,
  insta_count INTEGER DEFAULT 0,
  celeb_mentions INTEGER DEFAULT 0,

  created_at TIMESTAMPTZ DEFAULT NOW(),
  expires_at TIMESTAMPTZ DEFAULT NOW() + INTERVAL '10 minutes'
);

CREATE INDEX idx_metrics_cache_expires ON metrics_cache(expires_at);

-- =====================================================
-- 9. metrics_snapshot: 지표 스냅샷
-- =====================================================
CREATE TABLE IF NOT EXISTS metrics_snapshot (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),

  index_value INTEGER NOT NULL,
  index_change DECIMAL(6, 2),

  sold_out_rate INTEGER,
  avg_wait_time INTEGER,
  celeb_mentions INTEGER,

  headline TEXT,

  components JSONB, -- 지수 구성 요소

  recorded_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE INDEX idx_metrics_date ON metrics_snapshot(recorded_at DESC);

-- =====================================================
-- Functions & Triggers
-- =====================================================

-- updated_at 자동 업데이트
CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER stores_updated_at
  BEFORE UPDATE ON stores
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

CREATE TRIGGER inventory_updated_at
  BEFORE UPDATE ON inventory
  FOR EACH ROW EXECUTE FUNCTION update_updated_at();

-- 주변 매장 검색 함수
CREATE OR REPLACE FUNCTION nearby_stores(
  p_lat DECIMAL,
  p_lng DECIMAL,
  p_radius_km DECIMAL DEFAULT 5,
  p_limit INTEGER DEFAULT 50
)
RETURNS TABLE (
  id UUID,
  name VARCHAR,
  category VARCHAR,
  address TEXT,
  lat DECIMAL,
  lng DECIMAL,
  rating DECIMAL,
  distance_km DECIMAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    s.id,
    s.name,
    s.category,
    s.address,
    s.lat,
    s.lng,
    s.rating,
    (
      6371 * acos(
        cos(radians(p_lat)) * cos(radians(s.lat)) *
        cos(radians(s.lng) - radians(p_lng)) +
        sin(radians(p_lat)) * sin(radians(s.lat))
      )
    )::DECIMAL(10, 2) AS distance_km
  FROM stores s
  WHERE s.lat IS NOT NULL AND s.lng IS NOT NULL
  HAVING (
    6371 * acos(
      cos(radians(p_lat)) * cos(radians(s.lat)) *
      cos(radians(s.lng) - radians(p_lng)) +
      sin(radians(p_lat)) * sin(radians(s.lat))
    )
  ) <= p_radius_km
  ORDER BY distance_km
  LIMIT p_limit;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- RLS (Row Level Security) Policies
-- =====================================================

-- Enable RLS
ALTER TABLE stores ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE trends_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE news_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_reports ENABLE ROW LEVEL SECURITY;

-- 읽기 정책 (모두 허용)
CREATE POLICY "Allow public read on stores" ON stores FOR SELECT USING (true);
CREATE POLICY "Allow public read on inventory" ON inventory FOR SELECT USING (true);
CREATE POLICY "Allow public read on trends_cache" ON trends_cache FOR SELECT USING (true);
CREATE POLICY "Allow public read on news_cache" ON news_cache FOR SELECT USING (true);

-- 쓰기 정책 (service role만)
CREATE POLICY "Allow service insert on stores" ON stores FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow service update on stores" ON stores FOR UPDATE USING (true);
CREATE POLICY "Allow service insert on inventory" ON inventory FOR INSERT WITH CHECK (true);
CREATE POLICY "Allow service update on inventory" ON inventory FOR UPDATE USING (true);

-- 사용자 제보는 누구나 가능
CREATE POLICY "Allow public insert on user_reports" ON user_reports FOR INSERT WITH CHECK (true);
