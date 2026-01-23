"use client";

import {
  RefreshCw,
  Star,
  Trash2,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { LoginModal } from "@/components/common/LoginModal";
import { useAuth } from "@/hooks/useAuth";
import { useTrends } from "@/hooks/useTrends";

export default function PortfolioPage() {
  const { user, isLoggedIn, sendOtp, verifyOtp, removeFromPortfolio } =
    useAuth();
  const { data: trendsData, isLoading, refetch } = useTrends(60_000);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const portfolioWithCurrentPrices = useMemo(() => {
    if (!user?.portfolio) {
      return [];
    }

    return user.portfolio.map((item) => {
      const currentStock = trendsData?.stocks?.find(
        (s) => s.id === item.stockId
      );
      const currentPrice = currentStock?.currentPrice || item.currentPrice;
      const returnPercent =
        ((currentPrice - item.avgPrice) / item.avgPrice) * 100;

      return {
        ...item,
        currentPrice,
        returnPercent,
        changePercent: currentStock?.changePercent || 0,
      };
    });
  }, [user?.portfolio, trendsData?.stocks]);

  const totalReturn = useMemo(() => {
    if (portfolioWithCurrentPrices.length === 0) {
      return 0;
    }
    const avgReturn =
      portfolioWithCurrentPrices.reduce(
        (sum, item) => sum + item.returnPercent,
        0
      ) / portfolioWithCurrentPrices.length;
    return avgReturn;
  }, [portfolioWithCurrentPrices]);

  const handleDelete = (stockId: string) => {
    if (confirm("포트폴리오에서 삭제하시겠습니까?")) {
      removeFromPortfolio(stockId);
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="px-4 py-4">
        <div className="flex min-h-[60vh] flex-col items-center justify-center">
          <div className="mb-4 text-6xl">🍪</div>
          <h2 className="mb-2 font-bold text-white text-xl">
            로그인이 필요합니다
          </h2>
          <p className="mb-6 text-center text-[var(--text-secondary)] text-sm">
            나만의 두쫀쿠 포트폴리오를 만들어보세요!
          </p>
          <button
            className="rounded-xl bg-[var(--accent-primary)] px-6 py-3 font-medium text-white"
            onClick={() => setShowLoginModal(true)}
          >
            시작하기
          </button>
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

  return (
    <div className="px-4 py-4">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="mb-1 font-bold text-white text-xl">내 포트폴리오</h1>
          <p className="text-[var(--text-secondary)] text-sm">
            실시간 가격 변동 추적
          </p>
        </div>
        <button
          className="p-2 text-[var(--text-tertiary)] transition-colors hover:text-white"
          disabled={isLoading}
          onClick={() => refetch()}
        >
          <RefreshCw className={isLoading ? "animate-spin" : ""} size={18} />
        </button>
      </div>
      <div className="card mb-4">
        <div className="mb-4 grid grid-cols-3 gap-4">
          <div>
            <div className="mb-1 text-[var(--text-tertiary)] text-xs">
              총 수익률
            </div>
            <div
              className={`font-bold text-xl ${
                totalReturn >= 0 ? "text-up" : "text-down"
              }`}
            >
              {totalReturn >= 0 ? "+" : ""}
              {totalReturn.toFixed(2)}%
            </div>
          </div>
          <div className="text-center">
            <div className="mb-1 text-[var(--text-tertiary)] text-xs">
              보유 종목
            </div>
            <div className="font-bold text-white text-xl">
              {portfolioWithCurrentPrices.length}개
            </div>
          </div>
          <div className="text-right">
            <div className="mb-1 text-[var(--text-tertiary)] text-xs">
              보유 코인
            </div>
            <div className="font-bold text-amber-400 text-xl">
              {(user?.coins || 0).toLocaleString()}
            </div>
          </div>
        </div>
        {user?.badges && user.badges.length > 0 && (
          <div className="flex items-center gap-2 border-[var(--card-border)] border-t pt-3">
            {user.badges.map((badge) => (
              <div
                className="flex items-center gap-1 rounded-full bg-[var(--card-border)] px-2 py-1 text-xs"
                key={badge.id}
              >
                <span>{badge.icon}</span>
                <span className="text-[var(--text-secondary)]">
                  {badge.name}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
      {portfolioWithCurrentPrices.length === 0 ? (
        <div className="py-10 text-center">
          <div className="mb-4 text-4xl">📋</div>
          <p className="mb-4 text-[var(--text-secondary)]">
            아직 포트폴리오가 비어있어요
          </p>
          <Link
            className="inline-block rounded-xl bg-[var(--accent-primary)] px-4 py-2 font-medium text-sm text-white"
            href="/stocks"
          >
            종목 둘러보기
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {portfolioWithCurrentPrices.map((item) => (
            <div className="card" key={item.stockId}>
              <div className="mb-3 flex items-start justify-between">
                <Link className="flex-1" href={`/stocks/${item.stockId}`}>
                  <div className="mb-1 flex items-center gap-2">
                    <span className="font-semibold text-white">
                      {item.stockName}
                    </span>
                    <span className="text-[var(--text-tertiary)] text-xs">
                      {item.ticker}
                    </span>
                  </div>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        className={
                          i < (item.rating || 0)
                            ? "fill-current text-[var(--accent-warning)]"
                            : "text-[var(--card-border)]"
                        }
                        key={i}
                        size={12}
                      />
                    ))}
                  </div>
                </Link>
                <button
                  className="p-2 text-[var(--text-tertiary)] transition-colors hover:text-[var(--stock-down)]"
                  onClick={() => handleDelete(item.stockId)}
                >
                  <Trash2 size={16} />
                </button>
              </div>
              {item.comment && (
                <p className="mb-3 text-[var(--text-secondary)] text-sm italic">
                  &ldquo;{item.comment}&rdquo;
                </p>
              )}
              <div className="grid grid-cols-3 gap-3 border-[var(--card-border)] border-t pt-3">
                <div>
                  <div className="text-[var(--text-tertiary)] text-xs">
                    현재가
                  </div>
                  <div className="font-medium text-white">
                    {item.currentPrice.toLocaleString()}원
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-[var(--text-tertiary)] text-xs">
                    오늘
                  </div>
                  <div
                    className={`font-medium ${
                      item.changePercent >= 0 ? "text-up" : "text-down"
                    }`}
                  >
                    {item.changePercent >= 0 ? "+" : ""}
                    {item.changePercent.toFixed(2)}%
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[var(--text-tertiary)] text-xs">
                    수익률
                  </div>
                  <div
                    className={`flex items-center justify-end gap-1 font-medium ${
                      item.returnPercent >= 0 ? "text-up" : "text-down"
                    }`}
                  >
                    {item.returnPercent >= 0 ? (
                      <TrendingUp size={14} />
                    ) : (
                      <TrendingDown size={14} />
                    )}
                    {item.returnPercent >= 0 ? "+" : ""}
                    {item.returnPercent.toFixed(2)}%
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
