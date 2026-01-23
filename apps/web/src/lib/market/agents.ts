import type {
  MarketAgent,
  MarketOrder,
  MarketState,
  OrderType,
  RetailPattern,
  StockState,
  WhalePattern,
} from "./types";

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

const WHALE_NAMES = [
  "김부장",
  "이사장",
  "박회장",
  "최전무",
  "정상무",
  "쿠키재벌",
  "두쫀대군",
  "피스타치오왕",
  "초코황제",
];

export function createWhaleAgents(count = 5): MarketAgent[] {
  const seed = Date.now();
  const random = seededRandom(seed);

  return Array.from({ length: count }, (_, i) => ({
    id: `whale_${i}`,
    type: "whale" as const,
    name: WHALE_NAMES[i] || `세력${i + 1}`,
    capital: 500_000 + Math.floor(random() * 1_000_000),
    positions: [],
    personality: {
      riskTolerance: 0.6 + random() * 0.3,
      fomo: 0.1 + random() * 0.2,
      patience: 0.6 + random() * 0.3,
      herdBehavior: 0.1 + random() * 0.2,
      contrarian: 0.4 + random() * 0.4,
    },
    lastActionAt: Date.now(),
  }));
}

export function determineWhalePattern(
  agent: MarketAgent,
  stock: StockState,
  market: MarketState,
  seed: number
): WhalePattern {
  const random = seededRandom(seed + hashString(agent.id));
  const r = random();

  const position = agent.positions.find((p) => p.stockId === stock.id);
  const hasPosition = position && position.quantity > 0;
  const profitPercent = position
    ? ((stock.currentPrice - position.avgPrice) / position.avgPrice) * 100
    : 0;

  if (market.sentiment === "extreme_bearish") {
    if (r < 0.5) {
      return "accumulate";
    }
    if (r < 0.7) {
      return "hold";
    }
    return "shake_out";
  }

  if (market.sentiment === "extreme_bullish") {
    if (hasPosition && profitPercent > 20) {
      if (r < 0.6) {
        return "distribute";
      }
      if (r < 0.8) {
        return "dump";
      }
    }
    return "hold";
  }

  if (hasPosition) {
    if (profitPercent > 30 && r < 0.4) {
      return "distribute";
    }
    if (profitPercent > 50 && r < 0.6) {
      return "dump";
    }
    if (profitPercent < -10 && r < 0.3) {
      return "shake_out";
    }
    if (r < 0.2) {
      return "accumulate";
    }
    return "hold";
  }

  if (stock.momentum < -0.3 && r < 0.4) {
    return "accumulate";
  }
  if (r < 0.15) {
    return "pump";
  }
  return "hold";
}

export function executeWhaleAction(
  agent: MarketAgent,
  stock: StockState,
  pattern: WhalePattern,
  seed: number
): MarketOrder | null {
  const random = seededRandom(seed);

  const baseQuantity = Math.floor((agent.capital * 0.1) / stock.currentPrice);

  switch (pattern) {
    case "accumulate":
      return {
        agentId: agent.id,
        agentType: "whale",
        stockId: stock.id,
        orderType: "buy",
        quantity: Math.floor(baseQuantity * (0.3 + random() * 0.3)),
        price: stock.currentPrice * (0.98 + random() * 0.02),
        timestamp: Date.now(),
        reason: "조용한 매집",
      };

    case "distribute": {
      const position = agent.positions.find((p) => p.stockId === stock.id);
      if (!position) {
        return null;
      }
      return {
        agentId: agent.id,
        agentType: "whale",
        stockId: stock.id,
        orderType: "sell",
        quantity: Math.floor(position.quantity * (0.2 + random() * 0.3)),
        price: stock.currentPrice * (1 + random() * 0.02),
        timestamp: Date.now(),
        reason: "물량 정리",
      };
    }

    case "pump":
      return {
        agentId: agent.id,
        agentType: "whale",
        stockId: stock.id,
        orderType: "buy",
        quantity: Math.floor(baseQuantity * (0.8 + random() * 0.4)),
        price: stock.currentPrice * (1.02 + random() * 0.03),
        timestamp: Date.now(),
        reason: "시세 조작 (펌프)",
      };

    case "dump": {
      const pos = agent.positions.find((p) => p.stockId === stock.id);
      if (!pos) {
        return null;
      }
      return {
        agentId: agent.id,
        agentType: "whale",
        stockId: stock.id,
        orderType: "sell",
        quantity: Math.floor(pos.quantity * (0.6 + random() * 0.4)),
        price: stock.currentPrice * (0.95 + random() * 0.03),
        timestamp: Date.now(),
        reason: "시세 조작 (덤프)",
      };
    }

    case "shake_out":
      return {
        agentId: agent.id,
        agentType: "whale",
        stockId: stock.id,
        orderType: "sell",
        quantity: Math.floor(baseQuantity * 0.5),
        price: stock.currentPrice * 0.97,
        timestamp: Date.now(),
        reason: "개미 털기",
      };

    default:
      return null;
  }
}

export function createRetailAgents(count = 100): MarketAgent[] {
  const seed = Date.now() + 9999;
  const random = seededRandom(seed);

  return Array.from({ length: count }, (_, i) => ({
    id: `retail_${i}`,
    type: "retail" as const,
    name: `개미${i + 1}`,
    capital: 1000 + Math.floor(random() * 9000),
    positions: [],
    personality: {
      riskTolerance: 0.2 + random() * 0.5,
      fomo: 0.4 + random() * 0.5,
      patience: 0.1 + random() * 0.4,
      herdBehavior: 0.5 + random() * 0.4,
      contrarian: random() * 0.3,
    },
    lastActionAt: Date.now(),
  }));
}

export function determineRetailPattern(
  agent: MarketAgent,
  stock: StockState,
  _market: MarketState,
  recentPriceChange: number,
  seed: number
): RetailPattern {
  const random = seededRandom(seed + hashString(agent.id));
  const r = random();
  const p = agent.personality;

  const position = agent.positions.find((pos) => pos.stockId === stock.id);
  const hasPosition = position && position.quantity > 0;
  const profitPercent = position
    ? ((stock.currentPrice - position.avgPrice) / position.avgPrice) * 100
    : 0;

  if (recentPriceChange > 3 && r < p.fomo * 0.8) {
    return "fomo_buy";
  }

  if (
    recentPriceChange < -5 &&
    hasPosition &&
    profitPercent < 0 &&
    r < (1 - p.patience) * 0.7
  ) {
    return "panic_sell";
  }

  if (hasPosition && profitPercent < -15 && r < (1 - p.riskTolerance) * 0.5) {
    return "cut_loss";
  }

  if (hasPosition && profitPercent > 10 && r < (1 - p.patience) * 0.6) {
    return "profit_take";
  }

  if (recentPriceChange < -3 && r < p.contrarian * 0.5) {
    return "dip_buy";
  }

  if (stock.buyOrders > stock.sellOrders * 1.5 && r < p.herdBehavior * 0.4) {
    return hasPosition ? "hold" : "fomo_buy";
  }

  return "hold";
}

export function executeRetailAction(
  agent: MarketAgent,
  stock: StockState,
  pattern: RetailPattern,
  seed: number
): MarketOrder | null {
  const random = seededRandom(seed);

  const maxInvestment = agent.capital * (0.1 + random() * 0.2);
  const quantity = Math.max(1, Math.floor(maxInvestment / stock.currentPrice));

  switch (pattern) {
    case "fomo_buy":
      return {
        agentId: agent.id,
        agentType: "retail",
        stockId: stock.id,
        orderType: "buy",
        quantity,
        price: stock.currentPrice * (1.01 + random() * 0.02),
        timestamp: Date.now(),
        reason: "FOMO 매수",
      };

    case "panic_sell": {
      const panicPosition = agent.positions.find((p) => p.stockId === stock.id);
      if (!panicPosition) {
        return null;
      }
      return {
        agentId: agent.id,
        agentType: "retail",
        stockId: stock.id,
        orderType: "sell",
        quantity: panicPosition.quantity,
        price: stock.currentPrice * (0.97 + random() * 0.02),
        timestamp: Date.now(),
        reason: "공포 매도",
      };
    }

    case "dip_buy":
      return {
        agentId: agent.id,
        agentType: "retail",
        stockId: stock.id,
        orderType: "buy",
        quantity,
        price: stock.currentPrice * (0.99 + random() * 0.01),
        timestamp: Date.now(),
        reason: "저점 매수",
      };

    case "profit_take": {
      const profitPosition = agent.positions.find(
        (p) => p.stockId === stock.id
      );
      if (!profitPosition) {
        return null;
      }
      return {
        agentId: agent.id,
        agentType: "retail",
        stockId: stock.id,
        orderType: "sell",
        quantity: Math.ceil(profitPosition.quantity * (0.5 + random() * 0.5)),
        price: stock.currentPrice,
        timestamp: Date.now(),
        reason: "익절",
      };
    }

    case "cut_loss": {
      const lossPosition = agent.positions.find((p) => p.stockId === stock.id);
      if (!lossPosition) {
        return null;
      }
      return {
        agentId: agent.id,
        agentType: "retail",
        stockId: stock.id,
        orderType: "sell",
        quantity: lossPosition.quantity,
        price: stock.currentPrice * (0.98 + random() * 0.02),
        timestamp: Date.now(),
        reason: "손절",
      };
    }

    default:
      return null;
  }
}

export function createMarketMaker(): MarketAgent {
  return {
    id: "market_maker",
    type: "market_maker",
    name: "시장 조성자",
    capital: 10_000_000,
    positions: [],
    personality: {
      riskTolerance: 0.5,
      fomo: 0,
      patience: 1,
      herdBehavior: 0,
      contrarian: 0.5,
    },
    lastActionAt: Date.now(),
  };
}

export function executeMarketMakerAction(
  stock: StockState,
  seed: number
): MarketOrder | null {
  const random = seededRandom(seed);

  if (stock.volatility > 0.7) {
    const isBullish = stock.momentum > 0;
    return {
      agentId: "market_maker",
      agentType: "market_maker",
      stockId: stock.id,
      orderType: isBullish ? "sell" : "buy",
      quantity: Math.floor(stock.volume * 0.05),
      price: stock.currentPrice,
      timestamp: Date.now(),
      reason: "변동성 완화",
    };
  }

  if (random() < 0.3) {
    const orderType: OrderType = random() < 0.5 ? "buy" : "sell";
    return {
      agentId: "market_maker",
      agentType: "market_maker",
      stockId: stock.id,
      orderType,
      quantity: Math.floor(stock.volume * 0.02),
      price: stock.currentPrice * (orderType === "buy" ? 0.999 : 1.001),
      timestamp: Date.now(),
      reason: "유동성 공급",
    };
  }

  return null;
}
