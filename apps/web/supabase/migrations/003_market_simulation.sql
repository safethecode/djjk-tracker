DROP VIEW IF EXISTS price_candles_15m;
DROP VIEW IF EXISTS price_candles_1h;
DROP TABLE IF EXISTS trade_log;
DROP TABLE IF EXISTS agent_positions;
DROP TABLE IF EXISTS market_agents;
DROP TABLE IF EXISTS price_history;
DROP TABLE IF EXISTS stock_prices;
DROP TABLE IF EXISTS market_state;

CREATE TABLE stock_prices (
  stock_id UUID PRIMARY KEY REFERENCES stores(id) ON DELETE CASCADE,
  current_price INTEGER NOT NULL DEFAULT 0,
  previous_price INTEGER NOT NULL DEFAULT 0,
  day_open INTEGER NOT NULL DEFAULT 0,
  day_high INTEGER NOT NULL DEFAULT 0,
  day_low INTEGER NOT NULL DEFAULT 0,
  volume INTEGER NOT NULL DEFAULT 0,
  buy_orders INTEGER NOT NULL DEFAULT 0,
  sell_orders INTEGER NOT NULL DEFAULT 0,
  momentum REAL NOT NULL DEFAULT 0,
  volatility REAL NOT NULL DEFAULT 0.5,
  last_tick TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE price_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  stock_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  price INTEGER NOT NULL,
  previous_price INTEGER NOT NULL,
  change_percent REAL NOT NULL DEFAULT 0,
  volume INTEGER NOT NULL DEFAULT 0,
  buy_pressure REAL NOT NULL DEFAULT 0.5,
  sell_pressure REAL NOT NULL DEFAULT 0.5,
  time_interval TEXT NOT NULL CHECK (time_interval IN ('1M', '15M', '1H', '4H', '1D')),
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE market_state (
  id TEXT PRIMARY KEY DEFAULT 'global',
  sentiment TEXT NOT NULL DEFAULT 'neutral' CHECK (sentiment IN ('extreme_bullish', 'bullish', 'neutral', 'bearish', 'extreme_bearish')),
  volatility REAL NOT NULL DEFAULT 0.5,
  trend_strength REAL NOT NULL DEFAULT 0,
  momentum REAL NOT NULL DEFAULT 0,
  volume_24h INTEGER NOT NULL DEFAULT 0,
  last_update TIMESTAMPTZ DEFAULT NOW(),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE market_agents (
  id TEXT PRIMARY KEY,
  agent_type TEXT NOT NULL CHECK (agent_type IN ('whale', 'retail', 'market_maker')),
  name TEXT NOT NULL,
  capital INTEGER NOT NULL DEFAULT 0,
  total_profit INTEGER NOT NULL DEFAULT 0,
  trade_count INTEGER NOT NULL DEFAULT 0,
  win_rate REAL NOT NULL DEFAULT 0,
  last_action_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE agent_positions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id TEXT NOT NULL REFERENCES market_agents(id) ON DELETE CASCADE,
  stock_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  quantity INTEGER NOT NULL DEFAULT 0,
  avg_price INTEGER NOT NULL DEFAULT 0,
  unrealized_pnl INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(agent_id, stock_id)
);

CREATE TABLE trade_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  agent_id TEXT NOT NULL,
  agent_type TEXT NOT NULL,
  stock_id UUID NOT NULL REFERENCES stores(id) ON DELETE CASCADE,
  order_type TEXT NOT NULL CHECK (order_type IN ('buy', 'sell')),
  quantity INTEGER NOT NULL,
  price INTEGER NOT NULL,
  reason TEXT,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX idx_price_history_stock_recorded ON price_history(stock_id, recorded_at DESC);
CREATE INDEX idx_price_history_time_interval ON price_history(time_interval, recorded_at DESC);
CREATE INDEX idx_trade_log_stock ON trade_log(stock_id, recorded_at DESC);
CREATE INDEX idx_trade_log_agent ON trade_log(agent_id, recorded_at DESC);

ALTER TABLE stock_prices ENABLE ROW LEVEL SECURITY;
ALTER TABLE price_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE market_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE market_agents ENABLE ROW LEVEL SECURITY;
ALTER TABLE agent_positions ENABLE ROW LEVEL SECURITY;
ALTER TABLE trade_log ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read stock_prices" ON stock_prices;
DROP POLICY IF EXISTS "Public read price_history" ON price_history;
DROP POLICY IF EXISTS "Public read market_state" ON market_state;
DROP POLICY IF EXISTS "Public read market_agents" ON market_agents;
DROP POLICY IF EXISTS "Public read trade_log" ON trade_log;
DROP POLICY IF EXISTS "Service write stock_prices" ON stock_prices;
DROP POLICY IF EXISTS "Service write price_history" ON price_history;
DROP POLICY IF EXISTS "Service write market_state" ON market_state;
DROP POLICY IF EXISTS "Service write market_agents" ON market_agents;
DROP POLICY IF EXISTS "Service write agent_positions" ON agent_positions;
DROP POLICY IF EXISTS "Service write trade_log" ON trade_log;

CREATE POLICY "Public read stock_prices" ON stock_prices FOR SELECT USING (true);
CREATE POLICY "Public read price_history" ON price_history FOR SELECT USING (true);
CREATE POLICY "Public read market_state" ON market_state FOR SELECT USING (true);
CREATE POLICY "Public read market_agents" ON market_agents FOR SELECT USING (true);
CREATE POLICY "Public read trade_log" ON trade_log FOR SELECT USING (true);

CREATE POLICY "Service write stock_prices" ON stock_prices FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service write price_history" ON price_history FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service write market_state" ON market_state FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service write market_agents" ON market_agents FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service write agent_positions" ON agent_positions FOR ALL USING (true) WITH CHECK (true);
CREATE POLICY "Service write trade_log" ON trade_log FOR ALL USING (true) WITH CHECK (true);

CREATE VIEW price_candles_15m AS
SELECT
  stock_id,
  date_trunc('hour', recorded_at) + make_interval(mins => (EXTRACT(minute FROM recorded_at)::int / 15) * 15) as candle_time,
  (array_agg(price ORDER BY recorded_at ASC))[1] as open,
  MAX(price) as high,
  MIN(price) as low,
  (array_agg(price ORDER BY recorded_at DESC))[1] as close,
  SUM(volume) as volume,
  AVG(buy_pressure) as avg_buy_pressure,
  COUNT(*) as tick_count
FROM price_history
WHERE time_interval = '1M'
GROUP BY stock_id, date_trunc('hour', recorded_at) + make_interval(mins => (EXTRACT(minute FROM recorded_at)::int / 15) * 15);

CREATE VIEW price_candles_1h AS
SELECT
  stock_id,
  date_trunc('hour', recorded_at) as candle_time,
  (array_agg(price ORDER BY recorded_at ASC))[1] as open,
  MAX(price) as high,
  MIN(price) as low,
  (array_agg(price ORDER BY recorded_at DESC))[1] as close,
  SUM(volume) as volume,
  AVG(buy_pressure) as avg_buy_pressure,
  COUNT(*) as tick_count
FROM price_history
WHERE time_interval = '1M'
GROUP BY stock_id, date_trunc('hour', recorded_at);

CREATE OR REPLACE FUNCTION update_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS stock_prices_updated_at ON stock_prices;
DROP TRIGGER IF EXISTS market_state_updated_at ON market_state;
DROP TRIGGER IF EXISTS market_agents_updated_at ON market_agents;

CREATE TRIGGER stock_prices_updated_at BEFORE UPDATE ON stock_prices FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER market_state_updated_at BEFORE UPDATE ON market_state FOR EACH ROW EXECUTE FUNCTION update_updated_at();
CREATE TRIGGER market_agents_updated_at BEFORE UPDATE ON market_agents FOR EACH ROW EXECUTE FUNCTION update_updated_at();
