'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, TrendingUp, TrendingDown, Minus, Plus, Loader2 } from 'lucide-react';
import { StockDetailChart } from '@/components/charts/StockDetailChart';
import { CATEGORY_LABELS } from '@/lib/constants';
import { useTrends } from '@/hooks/useTrends';
import { useAuth } from '@/hooks/useAuth';
import { LoginModal } from '@/components/common/LoginModal';

function hashString(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = ((hash << 5) - hash) + str.charCodeAt(i);
    hash = hash & hash;
  }
  return Math.abs(hash);
}

function seededRandom(seed: number): number {
  const s = (seed * 1103515245 + 12345) & 0x7fffffff;
  return s / 0x7fffffff;
}

export default function StockDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoggedIn, session, sendOtp, verifyOtp } = useAuth();
  const { data: trendsData, isLoading } = useTrends(60000);

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [quantity, setQuantity] = useState(1);
  const [activeTab, setActiveTab] = useState<'buy' | 'sell'>('buy');
  const [isTrading, setIsTrading] = useState(false);
  const [livePrice, setLivePrice] = useState<number | null>(null);
  const [priceDirection, setPriceDirection] = useState<'up' | 'down' | null>(null);

  const stock = useMemo(() => {
    return trendsData?.stocks.find((s) => s.id === params.id);
  }, [trendsData?.stocks, params.id]);

  const currentPrice = livePrice ?? stock?.currentPrice ?? 0;

  const userPosition = useMemo(() => {
    if (!user || !stock) return null;
    return user.portfolio.find(p => p.stockId === stock.id);
  }, [user, stock]);

  useEffect(() => {
    if (!stock) return;

    const interval = setInterval(() => {
      const now = Date.now();
      const seed = hashString(stock.id) + Math.floor(now / 5000);
      const random = seededRandom(seed);
      const change = (random - 0.5) * stock.currentPrice * 0.002;
      const newPrice = Math.max(100, Math.round(stock.currentPrice + change));

      setLivePrice(prev => {
        if (prev === null) return newPrice;
        setPriceDirection(newPrice > prev ? 'up' : newPrice < prev ? 'down' : null);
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
    if (!isLoggedIn || !stock || !session) {
      setShowLoginModal(true);
      return;
    }

    if (quantity <= 0) return;

    setIsTrading(true);
    try {
      const response = await fetch('/api/trading', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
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
        alert(activeTab === 'buy'
          ? `${stock.name} ${quantity}주 매수 완료! (${result.data.totalCost.toLocaleString()}원)`
          : `${stock.name} ${quantity}주 매도 완료! (${result.data.totalProceeds.toLocaleString()}원, 수익: ${result.data.profit >= 0 ? '+' : ''}${result.data.profit.toLocaleString()}원)`
        );
        window.location.reload();
      } else {
        alert(result.error);
      }
    } catch (error) {
      alert('거래 중 오류가 발생했습니다');
    } finally {
      setIsTrading(false);
    }
  }, [isLoggedIn, stock, session, quantity, activeTab, currentPrice]);

  if (isLoading && !trendsData) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="animate-spin text-[var(--text-tertiary)]" size={32} />
      </div>
    );
  }

  if (!stock) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-[var(--text-secondary)]">종목을 찾을 수 없습니다</div>
      </div>
    );
  }

  const isPositive = stock.changePercent >= 0;
  const totalCost = quantity * currentPrice;
  const maxBuyQuantity = user ? Math.floor(user.coins / currentPrice) : 0;
  const maxSellQuantity = userPosition?.quantity || 0;

  return (
    <div className="px-4 py-4 pb-32">
      <div className="flex items-center gap-3 mb-4">
        <button
          onClick={() => router.back()}
          className="p-2 -ml-2 text-[var(--text-secondary)] hover:text-white transition-colors"
        >
          <ArrowLeft size={24} />
        </button>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold text-white">{stock.name}</h1>
            <span className="text-sm text-[var(--text-tertiary)]">{stock.ticker}</span>
          </div>
          <span className="text-xs text-[var(--text-tertiary)]">
            {CATEGORY_LABELS[stock.category]}
          </span>
        </div>
      </div>

      <div className="card mb-4">
        <div className="flex items-baseline justify-between mb-4">
          <span className={`text-3xl font-bold transition-colors duration-300 ${
            priceDirection === 'up' ? 'text-[var(--stock-up)]' :
            priceDirection === 'down' ? 'text-[var(--stock-down)]' : 'text-white'
          }`}>
            {currentPrice.toLocaleString()}원
          </span>
          <div className={`flex items-center gap-1 ${isPositive ? 'text-up' : 'text-down'}`}>
            {isPositive ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
            <span className="font-semibold">
              {isPositive ? '+' : ''}{stock.changePercent.toFixed(2)}%
            </span>
          </div>
        </div>
        <StockDetailChart
          stockId={stock.id}
          initialData={stock.priceHistory}
          isPositive={isPositive}
          height={200}
          currentPrice={currentPrice}
        />
      </div>

      {userPosition && (
        <div className="card mb-4">
          <h2 className="font-semibold text-white mb-3">내 보유</h2>
          <div className="grid grid-cols-3 gap-4">
            <div>
              <div className="text-xs text-[var(--text-tertiary)] mb-1">보유 수량</div>
              <div className="font-bold text-white">{userPosition.quantity}주</div>
            </div>
            <div>
              <div className="text-xs text-[var(--text-tertiary)] mb-1">평균 단가</div>
              <div className="font-medium text-white">{userPosition.avgPrice?.toLocaleString() || '-'}원</div>
            </div>
            <div>
              <div className="text-xs text-[var(--text-tertiary)] mb-1">평가 손익</div>
              {(() => {
                const profit = (currentPrice - (userPosition.avgPrice || currentPrice)) * userPosition.quantity;
                const profitPercent = userPosition.avgPrice ? ((currentPrice - userPosition.avgPrice) / userPosition.avgPrice * 100) : 0;
                return (
                  <div className={`font-bold ${profit >= 0 ? 'text-[var(--stock-up)]' : 'text-[var(--stock-down)]'}`}>
                    {profit >= 0 ? '+' : ''}{profit.toLocaleString()}원
                    <span className="text-xs ml-1">({profitPercent >= 0 ? '+' : ''}{profitPercent.toFixed(1)}%)</span>
                  </div>
                );
              })()}
            </div>
          </div>
        </div>
      )}

      <div className="card">
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => { setActiveTab('buy'); setQuantity(1); }}
            className={`flex-1 py-2 rounded-lg font-medium transition-colors ${
              activeTab === 'buy'
                ? 'bg-[var(--stock-up)] text-white'
                : 'bg-[var(--card-border)] text-[var(--text-secondary)]'
            }`}
          >
            매수
          </button>
          <button
            onClick={() => { setActiveTab('sell'); setQuantity(1); }}
            className={`flex-1 py-2 rounded-lg font-medium transition-colors ${
              activeTab === 'sell'
                ? 'bg-[var(--stock-down)] text-white'
                : 'bg-[var(--card-border)] text-[var(--text-secondary)]'
            }`}
            disabled={!userPosition}
          >
            매도
          </button>
        </div>

        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm text-[var(--text-secondary)]">수량</span>
            <span className="text-xs text-[var(--text-tertiary)]">
              {activeTab === 'buy'
                ? `최대 ${maxBuyQuantity.toLocaleString()}주`
                : `보유 ${maxSellQuantity.toLocaleString()}주`
              }
            </span>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => setQuantity(q => Math.max(1, q - 1))}
              className="w-10 h-10 rounded-full bg-[var(--card-border)] flex items-center justify-center text-white hover:bg-[var(--divider)] transition-colors"
            >
              <Minus size={20} />
            </button>
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              value={quantity}
              onChange={(e) => {
                const val = parseInt(e.target.value) || 1;
                const max = activeTab === 'buy' ? maxBuyQuantity : maxSellQuantity;
                setQuantity(Math.min(Math.max(1, val), max || 1));
              }}
              className="flex-1 text-center text-2xl font-bold bg-transparent text-white border-none outline-none"
            />
            <button
              onClick={() => {
                const max = activeTab === 'buy' ? maxBuyQuantity : maxSellQuantity;
                setQuantity(q => Math.min(max, q + 1));
              }}
              className="w-10 h-10 rounded-full bg-[var(--card-border)] flex items-center justify-center text-white hover:bg-[var(--divider)] transition-colors"
            >
              <Plus size={20} />
            </button>
          </div>
          <div className="flex justify-center gap-2 mt-3">
            {[10, 25, 50, 100].map(percent => (
              <button
                key={percent}
                onClick={() => {
                  const max = activeTab === 'buy' ? maxBuyQuantity : maxSellQuantity;
                  setQuantity(Math.max(1, Math.floor(max * percent / 100)));
                }}
                className="px-3 py-1 text-xs rounded-full bg-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[var(--divider)]"
              >
                {percent}%
              </button>
            ))}
          </div>
        </div>

        <div className="border-t border-[var(--card-border)] pt-4 mb-4">
          <div className="flex justify-between mb-2">
            <span className="text-[var(--text-secondary)]">주문 단가</span>
            <span className="text-white font-medium">{currentPrice.toLocaleString()}원</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-secondary)]">총 {activeTab === 'buy' ? '매수' : '매도'} 금액</span>
            <span className="text-white font-bold text-lg">{totalCost.toLocaleString()}원</span>
          </div>
          {user && activeTab === 'buy' && (
            <div className="flex justify-between mt-2 text-sm">
              <span className="text-[var(--text-tertiary)]">보유 코인</span>
              <span className={user.coins >= totalCost ? 'text-[var(--text-secondary)]' : 'text-[var(--stock-down)]'}>
                {user.coins.toLocaleString()}원
              </span>
            </div>
          )}
        </div>

        <button
          onClick={handleTrade}
          disabled={
            isTrading ||
            !isLoggedIn ||
            quantity <= 0 ||
            (activeTab === 'buy' && (!user || user.coins < totalCost)) ||
            (activeTab === 'sell' && (!userPosition || userPosition.quantity < quantity))
          }
          className={`w-full py-4 rounded-xl font-bold text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed ${
            activeTab === 'buy' ? 'bg-[var(--stock-up)]' : 'bg-[var(--stock-down)]'
          }`}
        >
          {isTrading
            ? '처리 중...'
            : !isLoggedIn
              ? '로그인 필요'
              : activeTab === 'buy' && user && user.coins < totalCost
                ? '코인 부족'
                : `${quantity}주 ${activeTab === 'buy' ? '매수' : '매도'}하기`
          }
        </button>
      </div>

      <div className="card mt-4">
        <h2 className="font-semibold text-white mb-2">종목 정보</h2>
        <p className="text-sm text-[var(--text-secondary)] mb-3">{stock.description}</p>
        <div className="grid grid-cols-2 gap-3 text-sm">
          <div className="flex justify-between">
            <span className="text-[var(--text-tertiary)]">거래량</span>
            <span className="text-white">{stock.volume.toLocaleString()}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-[var(--text-tertiary)]">전일대비</span>
            <span className={isPositive ? 'text-[var(--stock-up)]' : 'text-[var(--stock-down)]'}>
              {isPositive ? '+' : ''}{(stock.currentPrice - stock.previousPrice).toLocaleString()}원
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
