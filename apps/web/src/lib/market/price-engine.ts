import {
  createMarketMaker,
  createRetailAgents,
  createWhaleAgents,
  determineRetailPattern,
  determineWhalePattern,
  executeMarketMakerAction,
  executeRetailAction,
  executeWhaleAction,
} from "./agents";
import type {
  MarketEvent,
  MarketEventType,
  MarketOrder,
  MarketSentiment,
  MarketState,
  PriceTick,
  StockState,
  StockTrait,
  StockTraitConfig,
} from "./types";

const TRAIT_CONFIGS: Record<StockTrait, StockTraitConfig> = {
  meme: {
    trait: "meme",
    baseVolatility: 1.5,
    priceMultiplier: 0.5,
    momentumBias: 0,
    eventChance: 0.3,
    maxDailyChange: 50,
  },
  bluechip: {
    trait: "bluechip",
    baseVolatility: 0.2,
    priceMultiplier: 5,
    momentumBias: 0.1,
    eventChance: 0.05,
    maxDailyChange: 10,
  },
  penny: {
    trait: "penny",
    baseVolatility: 1.2,
    priceMultiplier: 0.1,
    momentumBias: -0.1,
    eventChance: 0.2,
    maxDailyChange: 40,
  },
  growth: {
    trait: "growth",
    baseVolatility: 0.6,
    priceMultiplier: 2,
    momentumBias: 0.3,
    eventChance: 0.15,
    maxDailyChange: 25,
  },
  volatile: {
    trait: "volatile",
    baseVolatility: 1.0,
    priceMultiplier: 1,
    momentumBias: 0,
    eventChance: 0.25,
    maxDailyChange: 35,
  },
  dead: {
    trait: "dead",
    baseVolatility: 0.8,
    priceMultiplier: 0.05,
    momentumBias: -0.3,
    eventChance: 0.15,
    maxDailyChange: 60,
  },
};

export function determineStockTrait(stockId: string, seed: number): StockTrait {
  const hash = hashString(stockId) + seed;
  const random = seededRandom(hash);
  const r = random();

  if (r < 0.15) return "meme";
  if (r < 0.35) return "bluechip";
  if (r < 0.50) return "penny";
  if (r < 0.75) return "growth";
  if (r < 0.90) return "volatile";
  return "dead";
}

export function maybeGenerateEvent(
  stock: StockState,
  seed: number
): MarketEvent | null {
  const trait = stock.trait || "volatile";
  const config = TRAIT_CONFIGS[trait];
  const random = seededRandom(seed + hashString(stock.id) + Date.now());

  if (random() > config.eventChance) return null;

  const eventTypes: MarketEventType[] = [];
  const r = random();

  switch (trait) {
    case "meme":
      eventTypes.push(
        r < 0.4 ? "fomo_rally" : r < 0.7 ? "whale_pump" : "panic_crash"
      );
      break;
    case "dead":
      eventTypes.push(
        r < 0.3 ? "delisting_fear" : r < 0.5 ? "whale_pump" : "news_negative"
      );
      break;
    case "penny":
      eventTypes.push(
        r < 0.5 ? "whale_pump" : r < 0.8 ? "whale_dump" : "theme_surge"
      );
      break;
    case "growth":
      eventTypes.push(
        r < 0.6 ? "news_positive" : r < 0.8 ? "theme_surge" : "news_negative"
      );
      break;
    case "bluechip":
      eventTypes.push(r < 0.7 ? "news_positive" : "news_negative");
      break;
    default:
      eventTypes.push(
        r < 0.3
          ? "whale_pump"
          : r < 0.5
            ? "whale_dump"
            : r < 0.7
              ? "news_positive"
              : "news_negative"
      );
  }

  const eventType: MarketEventType = eventTypes[0] || "news_positive";
  const intensity = 0.5 + random() * 2.0;
  const duration = 5 + Math.floor(random() * 25); 

  const descriptions: Record<MarketEventType, string[]> = {
    news_positive: ["호재 발생!", "긍정적 뉴스!", "기대감 상승!"],
    news_negative: ["악재 발생!", "부정적 뉴스!", "우려 확산!"],
    whale_pump: ["세력 매집!", "대량 매수 포착!", "큰손 진입!"],
    whale_dump: ["세력 매도!", "대량 매도 포착!", "큰손 이탈!"],
    fomo_rally: ["FOMO 랠리!", "매수 열풍!", "급등 중!"],
    panic_crash: ["패닉 셀!", "투매 발생!", "급락 중!"],
    theme_surge: ["테마 급등!", "관련주 상승!", "섹터 강세!"],
    delisting_fear: ["상폐 우려!", "관리종목 지정 가능성!", "위기 상황!"],
  };

  const descList = descriptions[eventType];
  const descIndex = Math.floor(random() * descList.length);

  return {
    id: `event_${stock.id}_${Date.now()}`,
    type: eventType,
    stockId: stock.id,
    intensity,
    duration,
    startedAt: Date.now(),
    description: descList[descIndex] ?? descList[0] ?? "이벤트 발생!",
  };
}

function calculateEventImpact(event: MarketEvent | null | undefined): number {
  if (!event) return 0;

  const elapsed = (Date.now() - event.startedAt) / 60000;
  if (elapsed > event.duration) return 0;

  const timeDecay = 1 - elapsed / event.duration;
  const baseImpact = event.intensity * 0.05 * timeDecay;

  const positiveEvents: MarketEventType[] = [
    "news_positive",
    "whale_pump",
    "fomo_rally",
    "theme_surge",
  ];
  const isPositive = positiveEvents.includes(event.type);

  return isPositive ? baseImpact : -baseImpact;
}

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1_103_515_245 + 12_345) & 0x7f_ff_ff_ff;
    return s / 0x7f_ff_ff_ff;
  };
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = (hash << 5) - hash + char;
    hash &= hash;
  }
  return Math.abs(hash);
}

function getMinuteSeed(): number {
  const now = new Date();
  return (
    now.getFullYear() * 100_000_000 +
    (now.getMonth() + 1) * 1_000_000 +
    now.getDate() * 10_000 +
    now.getHours() * 100 +
    now.getMinutes()
  );
}

export function calculateMarketSentiment(
  recentChanges: number[],
  newsScore: number,
  trendInterest: number
): MarketSentiment {
  const avgChange =
    recentChanges.length > 0
      ? recentChanges.reduce((a, b) => a + b, 0) / recentChanges.length
      : 0;

  const sentimentScore =
    avgChange * 0.4 + newsScore * 30 * 0.3 + (trendInterest - 50) * 0.3;

  if (sentimentScore > 15) {
    return "extreme_bullish";
  }
  if (sentimentScore > 5) {
    return "bullish";
  }
  if (sentimentScore < -15) {
    return "extreme_bearish";
  }
  if (sentimentScore < -5) {
    return "bearish";
  }
  return "neutral";
}

export function updateMarketState(
  _currentState: MarketState | null,
  stocks: StockState[],
  newsScore: number,
  trendInterest: number
): MarketState {
  const recentChanges = stocks.map((s) =>
    s.previousPrice > 0
      ? ((s.currentPrice - s.previousPrice) / s.previousPrice) * 100
      : 0
  );

  const avgVolatility =
    stocks.length > 0
      ? stocks.reduce((sum, s) => sum + s.volatility, 0) / stocks.length
      : 0.5;

  const avgMomentum =
    stocks.length > 0
      ? stocks.reduce((sum, s) => sum + s.momentum, 0) / stocks.length
      : 0;

  return {
    sentiment: calculateMarketSentiment(
      recentChanges,
      newsScore,
      trendInterest
    ),
    volatility: avgVolatility,
    trendStrength: Math.min(1, Math.max(-1, avgMomentum)),
    momentum: avgMomentum,
    volume24h: stocks.reduce((sum, s) => sum + s.volume, 0),
    lastUpdate: Date.now(),
  };
}

export function calculatePriceImpact(
  orders: MarketOrder[],
  currentPrice: number,
  baseVolatility: number,
  stock?: StockState
): { newPrice: number; buyPressure: number; sellPressure: number } {
  const trait = stock?.trait || "volatile";
  const config = TRAIT_CONFIGS[trait];

  if (orders.length === 0) {
    const randomDrift = (Math.random() - 0.5) * config.baseVolatility * 0.02;
    const driftedPrice = Math.max(10, currentPrice * (1 + randomDrift));
    return {
      newPrice: Math.round(driftedPrice),
      buyPressure: 0.5,
      sellPressure: 0.5,
    };
  }

  let buyVolume = 0;
  let sellVolume = 0;

  for (const order of orders) {
    if (order.orderType === "buy") {
      buyVolume += order.quantity;
    } else if (order.orderType === "sell") {
      sellVolume += order.quantity;
    }
  }

  const totalVolume = buyVolume + sellVolume;
  if (totalVolume === 0) {
    return { newPrice: currentPrice, buyPressure: 0.5, sellPressure: 0.5 };
  }

  const buyPressure = buyVolume / totalVolume;
  const sellPressure = sellVolume / totalVolume;

  const pressureDiff = buyPressure - sellPressure;
  const maxChange = config.baseVolatility * 0.15;
  let priceChange = pressureDiff * maxChange;

  const whaleOrders = orders.filter((o) => o.agentType === "whale");
  let whaleImpact = 0;
  for (const order of whaleOrders) {
    const impact =
      ((order.quantity * order.price) / (currentPrice * totalVolume)) * 0.1;
    whaleImpact += order.orderType === "buy" ? impact : -impact;
  }

  const streakCount = stock?.streakCount || 0;
  const streakMultiplier = 1 + Math.abs(streakCount) * 0.1;

  const eventImpact = calculateEventImpact(stock?.activeEvent);

  const momentumBias = config.momentumBias * 0.02;

  const finalChange =
    (priceChange + whaleImpact + eventImpact + momentumBias) * streakMultiplier;

  const maxDailyChangeRatio = config.maxDailyChange / 100;
  const clampedChange = Math.max(
    -maxDailyChangeRatio,
    Math.min(maxDailyChangeRatio, finalChange)
  );

  const newPrice = Math.max(10, currentPrice * (1 + clampedChange));

  return {
    newPrice: Math.round(newPrice),
    buyPressure,
    sellPressure,
  };
}

export function updateStockPrice(
  stock: StockState,
  market: MarketState,
  seed: number
): { updatedStock: StockState; tick: PriceTick; orders: MarketOrder[] } {
  const random = seededRandom(seed + hashString(stock.id));
  const orders: MarketOrder[] = [];

  const trait = stock.trait || "volatile";
  const config = TRAIT_CONFIGS[trait];

  const whaleCount = trait === "meme" || trait === "penny" ? 5 : 3;
  const whales = createWhaleAgents(whaleCount);
  const retailCount =
    trait === "meme" ? 50 + Math.floor(random() * 50) : 20 + Math.floor(random() * 30);
  const retails = createRetailAgents(retailCount);

  const recentChange =
    stock.previousPrice > 0
      ? ((stock.currentPrice - stock.previousPrice) / stock.previousPrice) * 100
      : 0;

  const minute = new Date().getMinutes();
  const isWhaleActiveMinute =
    minute % 5 === 0 || trait === "meme" || trait === "penny";

  for (const whale of whales) {
    if (isWhaleActiveMinute || random() < 0.3) {
      const pattern = determineWhalePattern(whale, stock, market, seed);
      const order = executeWhaleAction(whale, stock, pattern, seed);
      if (order) {
        orders.push(order);
      }
    }
  }

  for (const retail of retails) {
    if (random() < 0.5) {
      const pattern = determineRetailPattern(
        retail,
        stock,
        market,
        recentChange,
        seed
      );
      const order = executeRetailAction(retail, stock, pattern, seed);
      if (order) {
        orders.push(order);
      }
    }
  }

  if (trait !== "meme" && trait !== "penny" && trait !== "dead") {
    const mmOrder = executeMarketMakerAction(stock, seed);
    if (mmOrder) {
      orders.push(mmOrder);
    }
  }

  let activeEvent = stock.activeEvent;
  if (!activeEvent || Date.now() - activeEvent.startedAt > activeEvent.duration * 60000) {
    activeEvent = maybeGenerateEvent(stock, seed);
  }

  const { newPrice, buyPressure, sellPressure } = calculatePriceImpact(
    orders,
    stock.currentPrice,
    stock.volatility,
    { ...stock, activeEvent }
  );

  const noiseMultiplier = config.baseVolatility * 0.02;
  const noise = (random() - 0.5) * stock.currentPrice * noiseMultiplier;
  const finalPrice = Math.max(10, Math.round(newPrice + noise));

  const priceChange = (finalPrice - stock.currentPrice) / stock.currentPrice;

  const currentStreak = stock.streakCount || 0;
  let newStreakCount: number;
  if (priceChange > 0.001) {
    newStreakCount = currentStreak > 0 ? currentStreak + 1 : 1;
  } else if (priceChange < -0.001) {
    newStreakCount = currentStreak < 0 ? currentStreak - 1 : -1;
  } else {
    newStreakCount = 0;
  }

  const newMomentum = stock.momentum * 0.6 + priceChange * 15 * 0.4;

  const newVolatility = Math.min(
    2,
    Math.max(
      config.baseVolatility * 0.5,
      stock.volatility * 0.8 + Math.abs(priceChange) * 20 * 0.2
    )
  );

  const updatedStock: StockState = {
    ...stock,
    previousPrice: stock.currentPrice,
    currentPrice: finalPrice,
    dayHigh: Math.max(stock.dayHigh, finalPrice),
    dayLow: Math.min(stock.dayLow, finalPrice),
    volume: stock.volume + orders.reduce((sum, o) => sum + o.quantity, 0),
    buyOrders: orders.filter((o) => o.orderType === "buy").length,
    sellOrders: orders.filter((o) => o.orderType === "sell").length,
    momentum: Math.min(1, Math.max(-1, newMomentum)),
    volatility: newVolatility,
    lastTick: Date.now(),
    trait,
    streakCount: newStreakCount,
    activeEvent,
  };

  const tick: PriceTick = {
    stockId: stock.id,
    price: finalPrice,
    previousPrice: stock.currentPrice,
    changePercent: priceChange * 100,
    volume: orders.reduce((sum, o) => sum + o.quantity, 0),
    buyPressure,
    sellPressure,
    timestamp: Date.now(),
    interval: "1M",
  };

  return { updatedStock, tick, orders };
}

export async function runMarketTick(
  stocks: StockState[],
  market: MarketState,
  newsScore = 0,
  trendInterest = 50
): Promise<{
  updatedStocks: StockState[];
  ticks: PriceTick[];
  allOrders: MarketOrder[];
  updatedMarket: MarketState;
}> {
  const seed = getMinuteSeed();
  const updatedStocks: StockState[] = [];
  const ticks: PriceTick[] = [];
  const allOrders: MarketOrder[] = [];

  for (const stock of stocks) {
    const { updatedStock, tick, orders } = updateStockPrice(
      stock,
      market,
      seed
    );
    updatedStocks.push(updatedStock);
    ticks.push(tick);
    allOrders.push(...orders);
  }

  const updatedMarket = updateMarketState(
    market,
    updatedStocks,
    newsScore,
    trendInterest
  );

  return { updatedStocks, ticks, allOrders, updatedMarket };
}

export function initializeStockState(
  stockId: string,
  basePrice: number,
  seed: number
): StockState {
  const random = seededRandom(seed + hashString(stockId));

  const trait = determineStockTrait(stockId, seed);
  const config = TRAIT_CONFIGS[trait];

  const traitPrice = Math.round(basePrice * config.priceMultiplier);

  const priceVariation = 0.5 + random() * 1.0;
  const finalPrice = Math.max(10, Math.round(traitPrice * priceVariation));

  const initialVolatility =
    config.baseVolatility * (0.8 + random() * 0.4);

  const initialMomentum =
    config.momentumBias + (random() - 0.5) * 0.4;

  return {
    id: stockId,
    currentPrice: finalPrice,
    previousPrice: finalPrice,
    dayOpen: finalPrice,
    dayHigh: finalPrice,
    dayLow: finalPrice,
    volume: Math.floor(random() * 10_000),
    buyOrders: 0,
    sellOrders: 0,
    momentum: Math.min(1, Math.max(-1, initialMomentum)),
    volatility: Math.min(2, Math.max(0.1, initialVolatility)),
    lastTick: Date.now(),
    trait,
    streakCount: 0,
    activeEvent: null,
  };
}
