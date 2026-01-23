export * from "./inventory";
export * from "./store";

export interface User {
  id: string;
  phone?: string;
  nickname: string;
  createdAt: number;
  coins: number;
  badges: Badge[];
  predictions: PredictionRecord[];
  portfolio: PortfolioItem[];
}

export interface Badge {
  id: string;
  name: string;
  icon: string;
  earnedAt: number;
}

export interface Stock {
  id: string;
  name: string;
  ticker: string;
  category: StockCategory;
  description: string;
  image?: string;
  currentPrice: number;
  previousPrice: number;
  changePercent: number;
  volume: number;
  buyVotes: number;
  sellVotes: number;
  priceHistory: PricePoint[];
  reviews: Review[];
  avgRating: number;
}

export type StockCategory = "bluechip" | "mid" | "small" | "theme" | "etf";

export interface PricePoint {
  timestamp: number;
  price: number;
}

export interface Review {
  userId: string;
  nickname: string;
  rating: number;
  comment: string;
  createdAt: number;
}

export interface PortfolioItem {
  stockId: string;
  stockName: string;
  ticker: string;
  quantity: number;
  avgPrice: number;
  addedAt: number;
  currentPrice: number;
  totalValue: number;
  totalCost: number;
  returnPercent: number;
  returnAmount: number;
  rating?: number;
  comment?: string;
}

export interface DJJKIndex {
  value: number;
  previousValue: number;
  changePercent: number;
  timestamp: number;
  components: IndexComponent[];
  headline: string;
}

export interface IndexComponent {
  name: string;
  value: number;
  weight: number;
  change: number;
}

export interface Prediction {
  id: string;
  question: string;
  description: string;
  options: PredictionOption[];
  endDate: number;
  status: "active" | "closed" | "resolved";
  totalParticipants: number;
  correctOptionId?: string;
  category: PredictionCategory;
}

export type PredictionCategory = "trend" | "celeb" | "product" | "event";

export interface PredictionOption {
  id: string;
  text: string;
  odds: number;
  participants: number;
}

export interface PredictionRecord {
  predictionId: string;
  optionId: string;
  betAmount: number;
  createdAt: number;
  result?: "win" | "lose" | "pending";
  payout?: number;
}

export interface FOMOIndex {
  value: number;
  level: FOMOLevel;
  description: string;
  factors: FOMOFactor[];
  timestamp: number;
}

export type FOMOLevel =
  | "extreme_fear"
  | "fear"
  | "neutral"
  | "greed"
  | "extreme_greed";

export interface FOMOFactor {
  name: string;
  value: number;
  unit?: string;
  trend: "up" | "down" | "neutral";
}

export interface MarketNews {
  id: string;
  title: string;
  content: string;
  timestamp: number;
  sentiment: "bullish" | "bearish" | "neutral";
  tags: string[];
}

export interface LeaderboardEntry {
  userId: string;
  nickname: string;
  score: number;
  correctPredictions: number;
  totalPredictions: number;
  accuracy: number;
  rank: number;
  badges: Badge[];
}

export interface TrendData {
  keyword: string;
  interest: number;
  change: number;
  relatedQueries: string[];
}

export interface APIResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export type TrendPeriod = "15M" | "1H" | "4H" | "1D" | "1W" | "1M";

export interface TrendHistoryPoint {
  date: string;
  value: number;
  estimated?: boolean;
}

export interface TrendItem {
  keyword: string;
  interest: number;
  change: number;
  history: TrendHistoryPoint[];
}

export interface TrendsMetrics {
  soldOutRate: number;
  waitTime: number;
  instaHashtagCount: number;
  celebMentions: number;
}

export interface DynamicStock {
  id: string;
  name: string;
  ticker: string;
  category: StockCategory;
  description: string;
  currentPrice: number;
  previousPrice: number;
  changePercent: number;
  volume: number;
  buyVotes: number;
  sellVotes: number;
  trendInterest: number;
  priceHistory: PricePoint[];
  avgRating: number;
}

export interface NewsItem {
  id: string;
  title: string;
  description: string;
  link: string;
  pubDate: string;
  timestamp: number;
  sentiment: "bullish" | "bearish" | "neutral";
}

export interface TrendsData {
  index: DJJKIndex;
  trends: TrendItem[];
  stocks: DynamicStock[];
  news: NewsItem[];
  metrics: TrendsMetrics;
  timestamp: number;
}
