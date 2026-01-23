"use client";

import {
  ArrowLeft,
  Loader2,
  Minus,
  Plus,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { StockDetailChart } from "@/components/charts/StockDetailChart";
import { LoginModal } from "@/components/common/LoginModal";
import { useAuth } from "@/hooks/useAuth";
import { useTrends } from "@/hooks/useTrends";
import { CATEGORY_LABELS } from "@/lib/constants";

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = (hash << 5) - hash + str.charCodeAt(i);
    hash &= hash;
  }
  return Math.abs(hash);
}

function seededRandom(seed: number): number {
  const s = (seed * 1_103_515_245 + 12_345) & 0x7f_ff_ff_ff;
  return s / 0x7f_ff_ff_ff;
}

export default function StockDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoggedIn, session, sendOtp, verifyOtp } = useAuth();
  const { data: trendsData, isLoading } = useTrends(60_000);

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<"buy" | "sell">("buy");
  const [isTrading, setIsTrading] = useState(false);
  const [livePrice, setLivePrice] = useState<number | null>(null);
  const [priceDirection, setPriceDirection] = useState<"up" | "down" | null>(
    null
  );

  const stock = useMemo(() => {
    return trendsData?.stocks.find((s) => s.id === params.id);
  }, [trendsData?.stocks, params.id]);

  const currentPrice = livePrice ?? stock?.currentPrice ?? 0;

  const userPosition = useMemo(() => {
    if (!(user && stock)) {
      return null;
    }
    return user.portfolio.find((p) => p.stockId === stock.id);
  }, [user, stock]);

  useEffect(() => {
    if (!stock) {
      return;
    }

    const interval = setInterval(() => {
      const now = Date.now();
      const seed = hashString(stock.id) + Math.floor(now / 5000);
      const random = seededRandom(seed);
      const change = (random - 0.5) * stock.currentPrice * 0.002;
      const newPrice = Math.max(100, Math.round(stock.currentPrice + change));

      setLivePrice((prev) => {
        if (prev === null) {
          return newPrice;
        }
        setPriceDirection(
          newPrice > prev ? "up" : newPrice < prev ? "down" : null
        );
        return newPrice;
      });
    }, 3000);

    return () => clearInterval(interval);
  }, [stock]);

  useEffect(() => {
    if (priceDirection) {
      const timeout = setTimeout(() => setPriceDirection(null), 500);
      return () => clearTimeout(timeout);
    }
  }, [priceDirection]);

  const handleTrade = useCallback(async () => {
    if (!(isLoggedIn && stock && session)) {
      setShowLoginModal(true);
      return;
    }

    if (quantity <= 0) {
      return;
    }

    setIsTrading(true);
    try {
      const response = await fetch("/api/trading", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: activeTab,
          stockId: stock.id,
          stockName: stock.name,
          ticker: stock.ticker,
          quantity,
          price: currentPrice,
        }),
      });

      const result = await response.json();
      if (result.success) {
        alert(
          activeTab === "buy"
            ? `${stock.name} ${quantity}주 매수 완료! (${result.data.totalCost.toLocaleString()}원)`
            : `${stock.name} ${quantity}주 매도 완료! (${result.data.totalProceeds.toLocaleString()}원, 수익: ${result.data.profit >= 0 ? "+" : ""}${result.data.profit.toLocaleString()}원)`
        );
        window.location.reload();
      } else {
        alert(result.error);
      }
    } catch (_error) {
      alert("거래 중 오류가 발생했습니다");
    } finally {
      setIsTrading(false);
    }
  }, [isLoggedIn, stock, session, quantity, activeTab, currentPrice]);

  if (isLoading && !trendsData) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <Loader2
          className="animate-spin text-[var(--text-tertiary)]"
          size={32}
        />
      </div>
    );
  }

  if (!stock) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="text-[var(--text-secondary)]">
          종목을 찾을 수 없습니다
        </div>
      </div>
    );
  }

  const isPositive = stock.changePercent >= 0;
  const totalCost = quantity * currentPrice;
  const maxBuyQuantity = user ? Math.floor(user.coins / currentPrice) : 0;
  const maxSellQuantity = userPosition?.quantity || 0;

  return (
    <div className="px-4 py-4 pb-32">
      <div className="mb-4 flex items-center gap-3">
        <button
          className="-ml-2 p-2 text-[var(--text-secondary)] transition-colors hover:text-white"
          onClick={() => router.back()}
        >
          <ArrowLeft size={24} />
        </button>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-bold text-white text-xl">{stock.name}</h1>
            <span className="text-[var(--text-tertiary)] text-sm">
              {stock.ticker}
            </span>
          </div>
          <span className="text-[var(--text-tertiary)] text-xs">
            {CATEGORY_LABELS[stock.category]}
          </span>
        </div>
      </div>

      <div className="card mb-4">
        <div className="mb-4 flex items-baseline justify-between">
          <span
            className={`font-bold text-3xl transition-colors duration-300 ${
              priceDirection === "up"
                ? "text-[var(--stock-up)]"
                : priceDirection === "down"
                  ? "text-[var(--stock-down)]"
                  : "text-white"
            }`}
          >
            {currentPrice.toLocaleString()}원
          </span>
          <div
            className={`flex items-center gap-1 ${isPositive ? "text-up" : "text-down"}`}
          >
            {isPositive ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
            <span className="font-semibold">
              {isPositive ? "+" : ""}
              {stock.changePercent.toFixed(2)}%
            </span>
          </div>
        </div>
        <StockDetailChart
          currentPrice={currentPrice}
          height={200}
          initialData={stock.priceHistory}
          isPositive={isPositive}
          stockId={stock.id}
        />
      </div>

      {userPosition && (
        <div className="card mb-4">
          <h2 className="mb-3 font-semibold text-white">내 보유</h2>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <div className="mb-1 text-[var(--text-tertiary)] text-xs">
                보유 수량
              </div>
              <div className="font-bold text-white">
                {userPosition.quantity}주
              </div>
            </div>
            <div>
              <div className="mb-1 text-[var(--text-tertiary)] text-xs">
                평균 단가
              </div>
              <div className="font-medium text-white">
                {userPosition.avgPrice?.toLocaleString() || "-"}원
              </div>
            </div>
            <div>
              <div className="mb-1 text-[var(--text-tertiary)] text-xs">
                평가 손익
              </div>
              {(() => {
                const profit =
                  (currentPrice - (userPosition.avgPrice || currentPrice)) *
                  userPosition.quantity;
                const profitPercent = userPosition.avgPrice
                  ? ((currentPrice - userPosition.avgPrice) /
                      userPosition.avgPrice) *
                    100
                  : 0;
                return (
                  <div
                    className={`font-bold ${profit >= 0 ? "text-[var(--stock-up)]" : "text-[var(--stock-down)]"}`}
                  >
                    {profit >= 0 ? "+" : ""}
                    {profit.toLocaleString()}원
                    <span className="ml-1 text-xs">
                      ({profitPercent >= 0 ? "+" : ""}
                      {profitPercent.toFixed(1)}%)
                    </span>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="mb-4 flex gap-2">
          <button
            className={`flex-1 rounded-lg py-2 font-medium transition-colors ${
              activeTab === "buy"
                ? "bg-[var(--stock-up)] text-white"
                : "bg-[var(--card-border)] text-[var(--text-secondary)]"
            }`}
            onClick={() => {
              setActiveTab("buy");
              setQuantity(1);
            }}
          >
            매수
          </button>
          <button
            className={`flex-1 rounded-lg py-2 font-medium transition-colors ${
              activeTab === "sell"
                ? "bg-[var(--stock-down)] text-white"
                : "bg-[var(--card-border)] text-[var(--text-secondary)]"
            }`}
            disabled={!userPosition}
            onClick={() => {
              setActiveTab("sell");
              setQuantity(1);
            }}
          >
            매도
          </button>
        </div>

        <div className="mb-4">
          <div className="mb-2 flex items-center justify-between">
            <span className="text-[var(--text-secondary)] text-sm">수량</span>
            <span className="text-[var(--text-tertiary)] text-xs">
              {activeTab === "buy"
                ? `최대 ${maxBuyQuantity.toLocaleString()}주`
                : `보유 ${maxSellQuantity.toLocaleString()}주`}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--card-border)] text-white transition-colors hover:bg-[var(--divider)]"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            >
              <Minus size={20} />
            </button>
            <input
              className="flex-1 border-none bg-transparent text-center font-bold text-2xl text-white outline-none"
              inputMode="numeric"
              onChange={(e) => {
                const val = Number.parseInt(e.target.value, 10) || 1;
                const max =
                  activeTab === "buy" ? maxBuyQuantity : maxSellQuantity;
                setQuantity(Math.min(Math.max(1, val), max || 1));
              }}
              pattern="[0-9]*"
              type="text"
              value={quantity}
            />
            <button
              className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--card-border)] text-white transition-colors hover:bg-[var(--divider)]"
              onClick={() => {
                const max =
                  activeTab === "buy" ? maxBuyQuantity : maxSellQuantity;
                setQuantity((q) => Math.min(max, q + 1));
              }}
            >
              <Plus size={20} />
            </button>
          </div>
          <div className="mt-3 flex justify-center gap-2">
            {[10, 25, 50, 100].map((percent) => (
              <button
                className="rounded-full bg-[var(--card-border)] px-3 py-1 text-[var(--text-secondary)] text-xs hover:bg-[var(--divider)]"
                key={percent}
                onClick={() => {
                  const max =
                    activeTab === "buy" ? maxBuyQuantity : maxSellQuantity;
                  setQuantity(Math.max(1, Math.floor((max * percent) / 100)));
                }}
              >
                {percent}%
              </button>
            ))}
          </div>
        </div>

        <div className="mb-4 border-[var(--card-border)] border-t pt-4">
          <div className="mb-2 flex justify-between">
            <span className="text-[var(--text-secondary)]">주문 단가</span>
            <span className="font-medium text-white">
              {currentPrice.toLocaleString()}원
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-secondary)]">
              총 {activeTab === "buy" ? "매수" : "매도"} 금액
            </span>
            <span className="font-bold text-lg text-white">
              {totalCost.toLocaleString()}원
            </span>
          </div>
          {user && activeTab === "buy" && (
            <div className="mt-2 flex justify-between text-sm">
              <span className="text-[var(--text-tertiary)]">보유 코인</span>
              <span
                className={
                  user.coins >= totalCost
                    ? "text-[var(--text-secondary)]"
                    : "text-[var(--stock-down)]"
                }
              >
                {user.coins.toLocaleString()}원
              </span>
            </div>
          )}
        </div>

        <button
          className={`w-full rounded-xl py-4 font-bold text-white transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
            activeTab === "buy"
              ? "bg-[var(--stock-up)]"
              : "bg-[var(--stock-down)]"
          }`}
          disabled={
            isTrading ||
            !isLoggedIn ||
            quantity <= 0 ||
            (activeTab === "buy" && (!user || user.coins < totalCost)) ||
            (activeTab === "sell" &&
              (!userPosition || userPosition.quantity < quantity))
          }
          onClick={handleTrade}
        >
          {isTrading
            ? "처리 중..."
            : isLoggedIn
              ? activeTab === "buy" && user && user.coins < totalCost
                ? "코인 부족"
                : `${quantity}주 ${activeTab === "buy" ? "매수" : "매도"}하기`
              : "로그인 필요"}
        </button>
      </div>

      <div className="card mt-4">
        <h2 className="mb-2 font-semibold text-white">종목 정보</h2>
        <p className="mb-3 text-[var(--text-secondary)] text-sm">
          {stock.description}
        </p>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="flex justify-between">
            <span className="text-[var(--text-tertiary)]">거래량</span>
            <span className="text-white">{stock.volume.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-tertiary)]">전일대비</span>
            <span
              className={
                isPositive
                  ? "text-[var(--stock-up)]"
                  : "text-[var(--stock-down)]"
              }
            >
              {isPositive ? "+" : ""}
              {(stock.currentPrice - stock.previousPrice).toLocaleString()}원
            </span>
          </div>
        </div>
      </div>

      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onSendOtp={sendOtp}
        onVerifyOtp={verifyOtp}
      />
    </div>
  );
}
