-- 예측 문항 마스터 테이블
CREATE TABLE IF NOT EXISTS predictions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL CHECK (category IN ('trend', 'celeb', 'product', 'event')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'closed', 'resolved')),
  end_date TIMESTAMPTZ NOT NULL,
  correct_option_id UUID,
  total_pool INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

-- 예측 옵션 테이블
CREATE TABLE IF NOT EXISTS prediction_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  prediction_id UUID NOT NULL REFERENCES predictions(id) ON DELETE CASCADE,
  option_text TEXT NOT NULL,
  odds DECIMAL(4,2) DEFAULT 2.0,
  bet_count INTEGER DEFAULT 0,
  total_amount INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- user_predictions 테이블 수정 (prediction_id를 UUID로 변경하고 외래키 추가)
-- 기존 TEXT 타입의 prediction_id를 UUID로 변경
ALTER TABLE user_predictions
  ALTER COLUMN prediction_id TYPE UUID USING prediction_id::uuid,
  ALTER COLUMN option_id TYPE UUID USING option_id::uuid;

-- 외래키 추가
ALTER TABLE user_predictions
  ADD CONSTRAINT fk_user_predictions_prediction
  FOREIGN KEY (prediction_id) REFERENCES predictions(id) ON DELETE CASCADE;

ALTER TABLE user_predictions
  ADD CONSTRAINT fk_user_predictions_option
  FOREIGN KEY (option_id) REFERENCES prediction_options(id) ON DELETE CASCADE;

-- 인덱스
CREATE INDEX IF NOT EXISTS idx_predictions_status ON predictions(status);
CREATE INDEX IF NOT EXISTS idx_predictions_end_date ON predictions(end_date);
CREATE INDEX IF NOT EXISTS idx_prediction_options_prediction_id ON prediction_options(prediction_id);
CREATE INDEX IF NOT EXISTS idx_user_predictions_prediction_id ON user_predictions(prediction_id);

-- RLS 정책
ALTER TABLE predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE prediction_options ENABLE ROW LEVEL SECURITY;

-- Predictions: 모든 사용자가 조회 가능
CREATE POLICY "Anyone can view predictions" ON predictions
  FOR SELECT USING (true);

-- Prediction Options: 모든 사용자가 조회 가능
CREATE POLICY "Anyone can view prediction options" ON prediction_options
  FOR SELECT USING (true);

-- 배당률 자동 계산 함수
CREATE OR REPLACE FUNCTION calculate_odds()
RETURNS TRIGGER AS $$
DECLARE
  total_bets INTEGER;
  option_bets INTEGER;
BEGIN
  -- 해당 예측의 전체 베팅 수
  SELECT COALESCE(SUM(bet_count), 0) INTO total_bets
  FROM prediction_options
  WHERE prediction_id = NEW.prediction_id;

  -- 총 베팅이 10 이상일 때만 배당률 조정
  IF total_bets >= 10 THEN
    -- 각 옵션의 배당률 업데이트
    UPDATE prediction_options
    SET odds = CASE
      WHEN bet_count > 0 THEN ROUND((total_bets::DECIMAL / bet_count) * 0.95, 2)
      ELSE 10.0
    END
    WHERE prediction_id = NEW.prediction_id;
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- 베팅 시 배당률 재계산 트리거
CREATE TRIGGER recalculate_odds_after_bet
  AFTER UPDATE OF bet_count ON prediction_options
  FOR EACH ROW
  EXECUTE FUNCTION calculate_odds();

-- 예측 총 풀 업데이트 함수
CREATE OR REPLACE FUNCTION update_prediction_pool()
RETURNS TRIGGER AS $$
BEGIN
  UPDATE predictions
  SET total_pool = (
    SELECT COALESCE(SUM(total_amount), 0)
    FROM prediction_options
    WHERE prediction_id = NEW.prediction_id
  )
  WHERE id = NEW.prediction_id;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_pool_after_bet
  AFTER UPDATE OF total_amount ON prediction_options
  FOR EACH ROW
  EXECUTE FUNCTION update_prediction_pool();

-- 초기 예측 문항 시드 데이터
INSERT INTO predictions (id, question, description, category, status, end_date) VALUES
  ('11111111-1111-1111-1111-111111111111', '다음 주 DJJK 지수가 상승할까?', '현재 지수 대비 다음 주 종가 예측', 'trend', 'active', NOW() + INTERVAL '7 days'),
  ('22222222-2222-2222-2222-222222222222', '이번 달 두바이 초콜릿 신제품이 출시될까?', '편의점 업계 신제품 출시 루머 확산 중', 'product', 'active', NOW() + INTERVAL '14 days'),
  ('33333333-3333-3333-3333-333333333333', '이번 달 인스타 언급량 1위 브랜드는?', '몽블랑제, 노티드, 폴바셋 경쟁 중', 'celeb', 'active', NOW() + INTERVAL '14 days'),
  ('44444444-4444-4444-4444-444444444444', '다음 주 품절률이 50% 이상일까?', '현재 주요 매장 품절률 추이 분석', 'event', 'active', NOW() + INTERVAL '7 days')
ON CONFLICT DO NOTHING;

-- 예측 옵션 시드 데이터
INSERT INTO prediction_options (id, prediction_id, option_text, odds) VALUES
  -- 예측 1: 지수 상승
  ('aaaa1111-1111-1111-1111-111111111111', '11111111-1111-1111-1111-111111111111', '상승한다', 1.8),
  ('aaaa1111-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', '하락한다', 2.2),
  -- 예측 2: 신제품 출시
  ('bbbb2222-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '출시된다', 1.5),
  ('bbbb2222-2222-2222-2222-222222222222', '22222222-2222-2222-2222-222222222222', '안된다', 2.8),
  -- 예측 3: 브랜드 언급량 1위
  ('cccc3333-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', '몽블랑제', 2.1),
  ('cccc3333-2222-2222-2222-222222222222', '33333333-3333-3333-3333-333333333333', '노티드', 2.5),
  ('cccc3333-3333-3333-3333-333333333333', '33333333-3333-3333-3333-333333333333', '폴바셋', 3.2),
  -- 예측 4: 품절률
  ('dddd4444-1111-1111-1111-111111111111', '44444444-4444-4444-4444-444444444444', '50% 이상', 1.9),
  ('dddd4444-2222-2222-2222-222222222222', '44444444-4444-4444-4444-444444444444', '50% 미만', 2.1)
ON CONFLICT DO NOTHING;
