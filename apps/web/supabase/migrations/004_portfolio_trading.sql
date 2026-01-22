ALTER TABLE user_portfolio ADD COLUMN IF NOT EXISTS quantity INTEGER NOT NULL DEFAULT 1;
ALTER TABLE user_portfolio ADD COLUMN IF NOT EXISTS avg_price INTEGER NOT NULL DEFAULT 0;

UPDATE user_portfolio SET avg_price = added_price WHERE avg_price = 0;

ALTER TABLE user_portfolio DROP COLUMN IF EXISTS rating;
ALTER TABLE user_portfolio DROP COLUMN IF EXISTS comment;
