'use client';

import { useState, useEffect, useMemo } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowLeft, TrendingUp, TrendingDown, Star, ThumbsUp, ThumbsDown, RefreshCw } from 'lucide-react';
import { StockChart } from '@/components/charts/StockChart';
import { CATEGORY_LABELS } from '@/lib/constants';
import { useTrends } from '@/hooks/useTrends';
import { useAuth } from '@/hooks/useAuth';
import { getVotes, saveVote } from '@/lib/auth';
import { LoginModal } from '@/components/common/LoginModal';

export default function StockDetailPage() {
  const params = useParams();
  const router = useRouter();
  const { user, isLoggedIn, sendOtp, verifyOtp, addToPortfolio } = useAuth();
  const { data: trendsData, isLoading, refetch } = useTrends(60000);

  const [showLoginModal, setShowLoginModal] = useState(false);
  const [userVote, setUserVote] = useState<'buy' | 'sell' | null>(null);
  const [localBuyVotes, setLocalBuyVotes] = useState(0);
  const [localSellVotes, setLocalSellVotes] = useState(0);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [showRatingForm, setShowRatingForm] = useState(false);

  const stock = useMemo(() => {
    return trendsData?.stocks.find((s) => s.id === params.id);
  }, [trendsData?.stocks, params.id]);

  useEffect(() => {
    if (stock) {
      setLocalBuyVotes(stock.buyVotes);
      setLocalSellVotes(stock.sellVotes);

      const votes = getVotes();
      const previousVote = votes[stock.id];
      if (previousVote) {
        setUserVote(previousVote);
      }
    }
  }, [stock]);

  if (isLoading && !trendsData) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-[var(--text-secondary)]">로딩 중...</div>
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
  const totalVotes = localBuyVotes + localSellVotes;
  const buyPercent = totalVotes > 0 ? (localBuyVotes / totalVotes) * 100 : 50;
  const sellPercent = totalVotes > 0 ? (localSellVotes / totalVotes) * 100 : 50;

  const handleVote = (type: 'buy' | 'sell') => {
    if (!isLoggedIn) {
      setShowLoginModal(true);
      return;
    }

    if (userVote === type) {
      setUserVote(null);
      if (type === 'buy') {
        setLocalBuyVotes((prev) => prev - 1);
      } else {
        setLocalSellVotes((prev) => prev - 1);
      }
      return;
    }

    if (userVote) {
      if (userVote === 'buy') {
        setLocalBuyVotes((prev) => prev - 1);
      } else {
        setLocalSellVotes((prev) => prev - 1);
      }
    }

    setUserVote(type);
    saveVote(stock.id, type);
    if (type === 'buy') {
      setLocalBuyVotes((prev) => prev + 1);
    } else {
      setLocalSellVotes((prev) => prev + 1);
    }
  };

  const handleAddToPortfolio = () => {
    if (!isLoggedIn) {
      setShowLoginModal(true);
      return;
    }
    setShowRatingForm(true);
  };

  const submitRating = () => {
    if (rating === 0) return;

    addToPortfolio({
      stockId: stock.id,
      stockName: stock.name,
      ticker: stock.ticker,
      rating,
      comment,
      addedAt: Date.now(),
      addedPrice: stock.currentPrice,
      currentPrice: stock.currentPrice,
      returnPercent: 0,
    });

    setShowRatingForm(false);
    setRating(0);
    setComment('');
    alert('포트폴리오에 추가되었습니다!');
  };

  return (
    <div className="px-4 py-4">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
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
        <button
          onClick={() => refetch()}
          className="p-2 text-[var(--text-tertiary)] hover:text-white transition-colors"
          disabled={isLoading}
        >
          <RefreshCw size={16} className={isLoading ? 'animate-spin' : ''} />
        </button>
      </div>
      <div className="card mb-4">
        <div className="flex items-baseline justify-between mb-4">
          <span className="text-3xl font-bold text-white">
            {stock.currentPrice.toLocaleString()}원
          </span>
          <div
            className={`flex items-center gap-1 ${isPositive ? 'text-up' : 'text-down'}`}
          >
            {isPositive ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
            <span className="font-semibold">
              {isPositive ? '+' : ''}{stock.changePercent.toFixed(2)}%
            </span>
          </div>
        </div>
        <div className="h-[200px]">
          <StockChart data={stock.priceHistory} isPositive={isPositive} height={200} />
        </div>
        <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-[var(--card-border)]">
          <div className="text-center">
            <div className="text-xs text-[var(--text-tertiary)] mb-1">거래량</div>
            <div className="font-medium text-white">{stock.volume.toLocaleString()}</div>
          </div>
          <div className="text-center">
            <div className="text-xs text-[var(--text-tertiary)] mb-1">평점</div>
            <div className="font-medium text-white flex items-center justify-center gap-1">
              <Star size={14} className="text-[var(--accent-warning)] fill-current" />
              {stock.avgRating.toFixed(1)}
            </div>
          </div>
          <div className="text-center">
            <div className="text-xs text-[var(--text-tertiary)] mb-1">전일대비</div>
            <div className={`font-medium ${isPositive ? 'text-up' : 'text-down'}`}>
              {isPositive ? '+' : ''}{(stock.currentPrice - stock.previousPrice).toLocaleString()}
            </div>
          </div>
        </div>
      </div>
      <div className="card mb-4">
        <h2 className="font-semibold text-white mb-4">투자 의견</h2>
        <div className="relative h-8 rounded-full overflow-hidden mb-4">
          <div
            className="absolute left-0 top-0 h-full bg-[var(--stock-up)] transition-all duration-300"
            style={{ width: `${buyPercent}%` }}
          />
          <div
            className="absolute right-0 top-0 h-full bg-[var(--stock-down)] transition-all duration-300"
            style={{ width: `${sellPercent}%` }}
          />
          <div className="absolute inset-0 flex items-center justify-between px-3 text-xs font-medium text-white">
            <span>매수 {buyPercent.toFixed(0)}%</span>
            <span>매도 {sellPercent.toFixed(0)}%</span>
          </div>
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => handleVote('buy')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-medium transition-all ${
              userVote === 'buy'
                ? 'bg-[var(--stock-up)] text-white'
                : 'bg-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[rgba(240,68,82,0.2)] hover:text-[var(--stock-up)]'
            }`}
          >
            <ThumbsUp size={18} />
            매수 ({localBuyVotes.toLocaleString()})
          </button>
          <button
            onClick={() => handleVote('sell')}
            className={`flex-1 flex items-center justify-center gap-2 py-3 rounded-xl font-medium transition-all ${
              userVote === 'sell'
                ? 'bg-[var(--stock-down)] text-white'
                : 'bg-[var(--card-border)] text-[var(--text-secondary)] hover:bg-[rgba(49,130,246,0.2)] hover:text-[var(--stock-down)]'
            }`}
          >
            <ThumbsDown size={18} />
            매도 ({localSellVotes.toLocaleString()})
          </button>
        </div>
      </div>
      <div className="card mb-4">
        <h2 className="font-semibold text-white mb-3">내 포트폴리오에 추가</h2>
        <p className="text-sm text-[var(--text-secondary)] mb-4">
          먹어본 두쫀쿠를 평가하고 나만의 포트폴리오를 만들어보세요!
        </p>
        {showRatingForm ? (
          <div className="space-y-4">
            <div>
              <div className="text-sm text-[var(--text-secondary)] mb-2">맛 평가</div>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    onClick={() => setRating(star)}
                    className="p-1"
                  >
                    <Star
                      size={28}
                      className={`transition-colors ${
                        star <= rating
                          ? 'text-[var(--accent-warning)] fill-current'
                          : 'text-[var(--card-border)]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="text-sm text-[var(--text-secondary)] mb-2">한줄평 (선택)</div>
              <input
                type="text"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="예: 쫀득함이 최고!"
                className="w-full px-4 py-3 bg-[var(--background)] border border-[var(--card-border)] rounded-xl text-white placeholder:text-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-primary)]"
                maxLength={50}
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => setShowRatingForm(false)}
                className="flex-1 py-3 rounded-xl font-medium bg-[var(--card-border)] text-[var(--text-secondary)]"
              >
                취소
              </button>
              <button
                onClick={submitRating}
                disabled={rating === 0}
                className="flex-1 py-3 rounded-xl font-medium bg-[var(--accent-primary)] text-white disabled:opacity-50"
              >
                추가하기
              </button>
            </div>
          </div>
        ) : (
          <button
            onClick={handleAddToPortfolio}
            className="w-full py-3 rounded-xl font-medium bg-[var(--accent-primary)] text-white"
          >
            포트폴리오에 추가
          </button>
        )}
      </div>
      <div className="card">
        <h2 className="font-semibold text-white mb-2">종목 정보</h2>
        <p className="text-sm text-[var(--text-secondary)]">{stock.description}</p>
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
