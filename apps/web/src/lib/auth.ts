import type { Badge, PortfolioItem, PredictionRecord, User } from "@/types";
import { STORAGE_KEYS } from "./constants";

function generateId(): string {
  return (
    Math.random().toString(36).substring(2, 15) +
    Math.random().toString(36).substring(2, 15)
  );
}

function generateNickname(): string {
  const adjectives = [
    "달콤한",
    "쫀득한",
    "행복한",
    "배고픈",
    "욕심많은",
    "부자",
    "현명한",
    "럭키",
  ];
  const nouns = [
    "투자자",
    "쿠키러버",
    "미식가",
    "트레이더",
    "예측왕",
    "개미",
    "슈퍼개미",
    "큰손",
  ];
  return `${adjectives[Math.floor(Math.random() * adjectives.length)]}${nouns[Math.floor(Math.random() * nouns.length)]}${Math.floor(Math.random() * 1000)}`;
}

export function createUser(nickname?: string): User {
  const user: User = {
    id: generateId(),
    nickname: nickname || generateNickname(),
    createdAt: Date.now(),
    coins: 10_000,
    badges: [
      {
        id: "newbie",
        name: "신규 투자자",
        icon: "🍪",
        earnedAt: Date.now(),
      },
    ],
    predictions: [],
    portfolio: [],
  };
  return user;
}

export function getUser(): User | null {
  if (typeof window === "undefined") {
    return null;
  }

  const stored = localStorage.getItem(STORAGE_KEYS.USER);
  if (!stored) {
    return null;
  }

  try {
    return JSON.parse(stored) as User;
  } catch {
    return null;
  }
}

export function saveUser(user: User): void {
  if (typeof window === "undefined") {
    return;
  }
  localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(user));
}

export function login(nickname?: string): User {
  let user = getUser();
  if (!user) {
    user = createUser(nickname);
    saveUser(user);
  }
  return user;
}

export function logout(): void {
  if (typeof window === "undefined") {
    return;
  }
  localStorage.removeItem(STORAGE_KEYS.USER);
}

export function updateNickname(nickname: string): User | null {
  const user = getUser();
  if (!user) {
    return null;
  }

  user.nickname = nickname;
  saveUser(user);
  return user;
}

export function updateCoins(amount: number): User | null {
  const user = getUser();
  if (!user) {
    return null;
  }

  user.coins = Math.max(0, user.coins + amount);
  saveUser(user);
  return user;
}

export function addBadge(badge: Badge): User | null {
  const user = getUser();
  if (!user) {
    return null;
  }

  if (user.badges.some((b) => b.id === badge.id)) {
    return user;
  }

  user.badges.push(badge);
  saveUser(user);
  return user;
}

export function addPrediction(record: PredictionRecord): User | null {
  const user = getUser();
  if (!user) {
    return null;
  }

  user.predictions.push(record);
  saveUser(user);
  return user;
}

export function addToPortfolio(item: PortfolioItem): User | null {
  const user = getUser();
  if (!user) {
    return null;
  }

  const existingIndex = user.portfolio.findIndex(
    (p) => p.stockId === item.stockId
  );
  if (existingIndex >= 0) {
    user.portfolio[existingIndex] = item;
  } else {
    user.portfolio.push(item);
  }

  saveUser(user);
  return user;
}

export function removeFromPortfolio(stockId: string): User | null {
  const user = getUser();
  if (!user) {
    return null;
  }

  user.portfolio = user.portfolio.filter((p) => p.stockId !== stockId);
  saveUser(user);
  return user;
}

export function getVotes(): Record<string, "buy" | "sell"> {
  if (typeof window === "undefined") {
    return {};
  }

  const stored = localStorage.getItem(STORAGE_KEYS.VOTES);
  if (!stored) {
    return {};
  }

  try {
    return JSON.parse(stored);
  } catch {
    return {};
  }
}

export function saveVote(stockId: string, vote: "buy" | "sell"): void {
  if (typeof window === "undefined") {
    return;
  }

  const votes = getVotes();
  votes[stockId] = vote;
  localStorage.setItem(STORAGE_KEYS.VOTES, JSON.stringify(votes));
}

export function getPredictionBets(): Record<
  string,
  { optionId: string; amount: number }
> {
  if (typeof window === "undefined") {
    return {};
  }

  const stored = localStorage.getItem(STORAGE_KEYS.PREDICTIONS);
  if (!stored) {
    return {};
  }

  try {
    return JSON.parse(stored);
  } catch {
    return {};
  }
}

export function savePredictionBet(
  predictionId: string,
  optionId: string,
  amount: number
): void {
  if (typeof window === "undefined") {
    return;
  }

  const bets = getPredictionBets();
  bets[predictionId] = { optionId, amount };
  localStorage.setItem(STORAGE_KEYS.PREDICTIONS, JSON.stringify(bets));
}
