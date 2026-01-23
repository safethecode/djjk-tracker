export type AgentType = "whale" | "retail" | "market_maker";
export type OrderType = "buy" | "sell" | "hold";
export type MarketSentiment =
  | "extreme_bullish"
  | "bullish"
  | "neutral"
  | "bearish"
  | "extreme_bearish";

export interface MarketAgent {
  id: string;
  type: AgentType;
  name: string;
  capital: number;
  positions: Position[];
  personality: AgentPersonality;
  lastActionAt: number;
}

export interface Position {
  stockId: string;
  quantity: number;
  avgPrice: number;
  currentValue: number;
}

export interface AgentPersonality {
  riskTolerance: number;
  fomo: number;
  patience: number;
  herdBehavior: number;
  contrarian: number;
}

export interface MarketOrder {
  agentId: string;
  agentType: AgentType;
  stockId: string;
  orderType: OrderType;
  quantity: number;
  price: number;
  timestamp: number;
  reason: string;
}

export interface PriceTick {
  stockId: string;
  price: number;
  previousPrice: number;
  changePercent: number;
  volume: number;
  buyPressure: number;
  sellPressure: number;
  timestamp: number;
  interval: "1M" | "15M" | "1H" | "4H" | "1D";
}

export interface MarketState {
  sentiment: MarketSentiment;
  volatility: number;
  trendStrength: number;
  momentum: number;
  volume24h: number;
  lastUpdate: number;
}

export type WhalePattern =
  | "accumulate"
  | "distribute"
  | "pump"
  | "dump"
  | "hold"
  | "shake_out";

export type RetailPattern =
  | "fomo_buy"
  | "panic_sell"
  | "dip_buy"
  | "profit_take"
  | "cut_loss"
  | "hold";

export type StockTrait =
  | "meme"
  | "bluechip"
  | "penny"
  | "growth"
  | "volatile"
  | "dead";

export interface StockTraitConfig {
  trait: StockTrait;
  baseVolatility: number;
  priceMultiplier: number;
  momentumBias: number;
  eventChance: number;
  maxDailyChange: number;
}

export type MarketEventType =
  | "news_positive"
  | "news_negative"
  | "whale_pump"
  | "whale_dump"
  | "fomo_rally"
  | "panic_crash"
  | "theme_surge"
  | "delisting_fear";

export interface MarketEvent {
  id: string;
  type: MarketEventType;
  stockId: string;
  intensity: number;
  duration: number;
  startedAt: number;
  description: string;
}

export interface StockState {
  id: string;
  currentPrice: number;
  previousPrice: number;
  dayOpen: number;
  dayHigh: number;
  dayLow: number;
  volume: number;
  buyOrders: number;
  sellOrders: number;
  momentum: number;
  volatility: number;
  lastTick: number;
  trait?: StockTrait;
  streakCount?: number;
  activeEvent?: MarketEvent | null;
}
