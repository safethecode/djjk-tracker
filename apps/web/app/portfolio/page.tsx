'use client';

import { useState, useMemo } from 'react';
import { TrendingUp, TrendingDown, Star, Trash2, RefreshCw } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useTrends } from '@/hooks/useTrends';
import { LoginModal } from '@/components/common/LoginModal';
import Link from 'next/link';

export default function PortfolioPage() {
  const { user, isLoggedIn, sendOtp, verifyOtp, removeFromPortfolio } = useAuth();
  const { data: trendsData, isLoading, refetch } = useTrends(60000);
  const [showLoginModal, setShowLoginModal] = useState(false);

  const portfolioWithCurrentPrices = useMemo(() => {
    if (!user?.portfolio) return [];

    return user.portfolio.map((item) => {
      const currentStock = trendsData?.stocks?.find((s) => s.id === item.stockId);
      const currentPrice = currentStock?.currentPrice || item.currentPrice;
      const returnPercent = ((currentPrice - item.avgPrice) / item.avgPrice) * 100;

      return {
        ...item,
        currentPrice,
        returnPercent,
        changePercent: currentStock?.changePercent || 0,
      };
    });
  }, [user?.portfolio, trendsData?.stocks]);

  const totalReturn = useMemo(() => {
    if (portfolioWithCurrentPrices.length === 0) return 0;
    const avgReturn = portfolioWithCurrentPrices.reduce((sum, item) => sum + item.returnPercent, 0) / portfolioWithCurrentPrices.length;
    return avgReturn;
  }, [portfolioWithCurrentPrices]);

  const handleDelete = (stockId: string) => {
    if (confirm('포트폴리오에서 삭제하시겠습니까?')) {
      removeFromPortfolio(stockId);
    }
  };

  if (!isLoggedIn) {
    return (
      <div className="px-4 py-4">
        <div className="flex flex-col items-center justify-center min-h-[60vh]">
          <div className="text-6xl mb-4">🍪</div>
          <h2 className="text-xl font-bold text-white mb-2">로그인이 필요합니다</h2>
          <p className="text-sm text-[var(--text-secondary)] text-center mb-6">
            나만의 두쫀쿠 포트폴리오를 만들어보세요!
          </p>
          <button
            onClick={() => setShowLoginModal(true)}
            className="px-6 py-3 rounded-xl font-medium bg-[var(--accent-primary)] text-white"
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
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-xl font-bold text-white mb-1">내 포트폴리오</h1>
          <p className="text-sm text-[var(--text-secondary)]">
            실시간 가격 변동 추적
          </p>
        </div>
        <button
          onClick={() => refetch()}
          className="p-2 text-[var(--text-tertiary)] hover:text-white transition-colors"
          disabled={isLoading}
        >
          <RefreshCw size={18} className={isLoading ? 'animate-spin' : ''} />
        </button>
      </div>
      <div className="card mb-4">
        <div className="grid grid-cols-3 gap-4 mb-4">
          <div>
            <div className="text-xs text-[var(--text-tertiary)] mb-1">총 수익률</div>
            <div
              className={`text-xl font-bold ${
                totalReturn >= 0 ? 'text-up' : 'text-down'
              }`}
            >
              {totalReturn >= 0 ? '+' : ''}{totalReturn.toFixed(2)}%
            </div>
          </div>
          <div className="text-center">
            <div className="text-xs text-[var(--text-tertiary)] mb-1">보유 종목</div>
            <div className="text-xl font-bold text-white">
              {portfolioWithCurrentPrices.length}개
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-[var(--text-tertiary)] mb-1">보유 코인</div>
            <div className="text-xl font-bold text-amber-400">
              {(user?.coins || 0).toLocaleString()}
            </div>
          </div>
        </div>
        {user?.badges && user.badges.length > 0 && (
          <div className="flex items-center gap-2 pt-3 border-t border-[var(--card-border)]">
            {user.badges.map((badge) => (
              <div
                key={badge.id}
                className="flex items-center gap-1 px-2 py-1 rounded-full bg-[var(--card-border)] text-xs"
              >
                <span>{badge.icon}</span>
                <span className="text-[var(--text-secondary)]">{badge.name}</span>
              </div>
            ))}
          </div>
        )}
      </div>
      {portfolioWithCurrentPrices.length === 0 ? (
        <div className="text-center py-10">
          <div className="text-4xl mb-4">📋</div>
          <p className="text-[var(--text-secondary)] mb-4">
            아직 포트폴리오가 비어있어요
          </p>
          <Link
            href="/stocks"
            className="inline-block px-4 py-2 rounded-xl bg-[var(--accent-primary)] text-white text-sm font-medium"
          >
            종목 둘러보기
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {portfolioWithCurrentPrices.map((item) => (
            <div key={item.stockId} className="card">
              <div className="flex items-start justify-between mb-3">
                <Link href={`/stocks/${item.stockId}`} className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-semibold text-white">{item.stockName}</span>
                    <span className="text-xs text-[var(--text-tertiary)]">{item.ticker}</span>
                  </div>
                  <div className="flex items-center gap-1">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        size={12}
                        className={i < (item.rating || 0) ? 'text-[var(--accent-warning)] fill-current' : 'text-[var(--card-border)]'}
                      />
                    ))}
                  </div>
                </Link>
                <button
                  onClick={() => handleDelete(item.stockId)}
                  className="p-2 text-[var(--text-tertiary)] hover:text-[var(--stock-down)] transition-colors"
                >
                  <Trash2 size={16} />
                </button>
              </div>
              {item.comment && (
                <p className="text-sm text-[var(--text-secondary)] mb-3 italic">
                  &ldquo;{item.comment}&rdquo;
                </p>
              )}
              <div className="grid grid-cols-3 gap-3 pt-3 border-t border-[var(--card-border)]">
                <div>
                  <div className="text-xs text-[var(--text-tertiary)]">현재가</div>
                  <div className="font-medium text-white">
                    {item.currentPrice.toLocaleString()}원
                  </div>
                </div>
                <div className="text-center">
                  <div className="text-xs text-[var(--text-tertiary)]">오늘</div>
                  <div
                    className={`font-medium ${
                      item.changePercent >= 0 ? 'text-up' : 'text-down'
                    }`}
                  >
                    {item.changePercent >= 0 ? '+' : ''}{item.changePercent.toFixed(2)}%
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs text-[var(--text-tertiary)]">수익률</div>
                  <div
                    className={`font-medium flex items-center justify-end gap-1 ${
                      item.returnPercent >= 0 ? 'text-up' : 'text-down'
                    }`}
                  >
                    {item.returnPercent >= 0 ? (
                      <TrendingUp size={14} />
                    ) : (
                      <TrendingDown size={14} />
                    )}
                    {item.returnPercent >= 0 ? '+' : ''}{item.returnPercent.toFixed(2)}%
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
