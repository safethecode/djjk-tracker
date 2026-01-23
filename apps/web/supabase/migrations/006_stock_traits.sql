-- 종목 특성 시스템 추가
-- trait: 종목 유형 (meme, bluechip, penny, growth, volatile, dead)
-- streak_count: 연속 상승/하락 횟수
-- active_event: 현재 활성화된 이벤트 (JSON)

ALTER TABLE stock_prices
ADD COLUMN IF NOT EXISTS trait TEXT CHECK (trait IN ('meme', 'bluechip', 'penny', 'growth', 'volatile', 'dead')),
ADD COLUMN IF NOT EXISTS streak_count INTEGER NOT NULL DEFAULT 0,
ADD COLUMN IF NOT EXISTS active_event JSONB;

-- 인덱스 추가 (특성별 조회 최적화)
CREATE INDEX IF NOT EXISTS idx_stock_prices_trait ON stock_prices(trait);

-- 코멘트 추가
COMMENT ON COLUMN stock_prices.trait IS '종목 특성: meme(밈주), bluechip(우량주), penny(동전주), growth(성장주), volatile(변동주), dead(상폐위기)';
COMMENT ON COLUMN stock_prices.streak_count IS '연속 상승/하락 횟수. 양수면 연속 상승, 음수면 연속 하락';
COMMENT ON COLUMN stock_prices.active_event IS '현재 활성화된 시장 이벤트 (호재/악재 등)';
