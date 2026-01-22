import type {
  MarketOrder,
  StockState,
  MarketState,
  MarketSentiment,
  PriceTick,
} from './types';
import {
  createWhaleAgents,
  createRetailAgents,
  createMarketMaker,
  determineWhalePattern,
  determineRetailPattern,
  executeWhaleAction,
  executeRetailAction,
  executeMarketMakerAction,
} from './agents';

function seededRandom(seed: number): () => number {
  let s = seed;
  return () => {
    s = (s * 1103515245 + 12345) & 0x7fffffff;
    return s / 0x7fffffff;
  };
}

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function getMinuteSeed(): number {
  const now = new Date();
  return now.getFullYear() * 100000000 +
    (now.getMonth() + 1) * 1000000 +
    now.getDate() * 10000 +
    now.getHours() * 100 +
    now.getMinutes();
}

export function calculateMarketSentiment(
  recentChanges: number[],
  newsScore: number,
  trendInterest: number,
): MarketSentiment {
  const avgChange = recentChanges.length > 0
    ? recentChanges.reduce((a, b) => a + b, 0) / recentChanges.length
    : 0;

  const sentimentScore = avgChange * 0.4 + newsScore * 30 * 0.3 + (trendInterest - 50) * 0.3;

  if (sentimentScore > 15) return 'extreme_bullish';
  if (sentimentScore > 5) return 'bullish';
  if (sentimentScore < -15) return 'extreme_bearish';
  if (sentimentScore < -5) return 'bearish';
  return 'neutral';
}

export function updateMarketState(
  currentState: MarketState | null,
  stocks: StockState[],
  newsScore: number,
  trendInterest: number
): MarketState {
  const recentChanges = stocks.map(s =>
    s.previousPrice > 0
      ? ((s.currentPrice - s.previousPrice) / s.previousPrice) * 100
      : 0
  );

  const avgVolatility = stocks.length > 0
    ? stocks.reduce((sum, s) => sum + s.volatility, 0) / stocks.length
    : 0.5;

  const avgMomentum = stocks.length > 0
    ? stocks.reduce((sum, s) => sum + s.momentum, 0) / stocks.length
    : 0;

  return {
    sentiment: calculateMarketSentiment(recentChanges, newsScore, trendInterest),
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
  baseVolatility: number
): { newPrice: number; buyPressure: number; sellPressure: number } {
  if (orders.length === 0) {
    return { newPrice: currentPrice, buyPressure: 0.5, sellPressure: 0.5 };
  }

  let buyVolume = 0;
  let sellVolume = 0;
  let buyValue = 0;
  let sellValue = 0;

  for (const order of orders) {
    if (order.orderType === 'buy') {
      buyVolume += order.quantity;
      buyValue += order.quantity * order.price;
    } else if (order.orderType === 'sell') {
      sellVolume += order.quantity;
      sellValue += order.quantity * order.price;
    }
  }

  const totalVolume = buyVolume + sellVolume;
  if (totalVolume === 0) {
    return { newPrice: currentPrice, buyPressure: 0.5, sellPressure: 0.5 };
  }

  const buyPressure = buyVolume / totalVolume;
  const sellPressure = sellVolume / totalVolume;

  const pressureDiff = buyPressure - sellPressure;
  const maxChange = baseVolatility * 0.05;
  const priceChange = pressureDiff * maxChange;

  const whaleOrders = orders.filter(o => o.agentType === 'whale');
  let whaleImpact = 0;
  for (const order of whaleOrders) {
    const impact = (order.quantity * order.price) / (currentPrice * totalVolume) * 0.02;
    whaleImpact += order.orderType === 'buy' ? impact : -impact;
  }

  const finalChange = priceChange + whaleImpact;
  const newPrice = Math.max(100, currentPrice * (1 + finalChange));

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

  const whales = createWhaleAgents(3);
  const retailCount = 20 + Math.floor(random() * 30);
  const retails = createRetailAgents(retailCount);
  const mm = createMarketMaker();

  const recentChange = stock.previousPrice > 0
    ? ((stock.currentPrice - stock.previousPrice) / stock.previousPrice) * 100
    : 0;

  const minute = new Date().getMinutes();
  const isWhaleActiveMinute = minute % 15 === 0;

  for (const whale of whales) {
    if (isWhaleActiveMinute || random() < 0.1) {
      const pattern = determineWhalePattern(whale, stock, market, seed);
      const order = executeWhaleAction(whale, stock, pattern, seed);
      if (order) orders.push(order);
    }
  }

  for (const retail of retails) {
    if (random() < 0.3) {
      const pattern = determineRetailPattern(retail, stock, market, recentChange, seed);
      const order = executeRetailAction(retail, stock, pattern, seed);
      if (order) orders.push(order);
    }
  }

  const mmOrder = executeMarketMakerAction(stock, seed);
  if (mmOrder) orders.push(mmOrder);

  const { newPrice, buyPressure, sellPressure } = calculatePriceImpact(
    orders,
    stock.currentPrice,
    stock.volatility
  );

  const noise = (random() - 0.5) * stock.currentPrice * 0.005;
  const finalPrice = Math.max(100, Math.round(newPrice + noise));

  const priceChange = (finalPrice - stock.currentPrice) / stock.currentPrice;
  const newMomentum = stock.momentum * 0.7 + priceChange * 10 * 0.3;

  const newVolatility = Math.min(1, Math.max(0.1,
    stock.volatility * 0.9 + Math.abs(priceChange) * 10 * 0.1
  ));

  const updatedStock: StockState = {
    ...stock,
    previousPrice: stock.currentPrice,
    currentPrice: finalPrice,
    dayHigh: Math.max(stock.dayHigh, finalPrice),
    dayLow: Math.min(stock.dayLow, finalPrice),
    volume: stock.volume + orders.reduce((sum, o) => sum + o.quantity, 0),
    buyOrders: orders.filter(o => o.orderType === 'buy').length,
    sellOrders: orders.filter(o => o.orderType === 'sell').length,
    momentum: Math.min(1, Math.max(-1, newMomentum)),
    volatility: newVolatility,
    lastTick: Date.now(),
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
    interval: '1M',
  };

  return { updatedStock, tick, orders };
}

export async function runMarketTick(
  stocks: StockState[],
  market: MarketState,
  newsScore: number = 0,
  trendInterest: number = 50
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
    const { updatedStock, tick, orders } = updateStockPrice(stock, market, seed);
    updatedStocks.push(updatedStock);
    ticks.push(tick);
    allOrders.push(...orders);
  }

  const updatedMarket = updateMarketState(market, updatedStocks, newsScore, trendInterest);

  return { updatedStocks, ticks, allOrders, updatedMarket };
}

export function initializeStockState(
  stockId: string,
  basePrice: number,
  seed: number
): StockState {
  const random = seededRandom(seed + hashString(stockId));

  return {
    id: stockId,
    currentPrice: basePrice,
    previousPrice: basePrice,
    dayOpen: basePrice,
    dayHigh: basePrice,
    dayLow: basePrice,
    volume: Math.floor(random() * 10000),
    buyOrders: 0,
    sellOrders: 0,
    momentum: (random() - 0.5) * 0.2,
    volatility: 0.3 + random() * 0.4,
    lastTick: Date.now(),
  };
}
