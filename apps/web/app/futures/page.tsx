'use client';

import { useState, useEffect } from 'react';
import { Clock, Users, TrendingUp, Zap } from 'lucide-react';
import { PREDICTIONS } from '@/lib/constants';
import { useAuth } from '@/hooks/useAuth';
import { getPredictionBets, savePredictionBet } from '@/lib/auth';
import { LoginModal } from '@/components/common/LoginModal';
import type { Prediction } from '@/types';

const CATEGORY_ICONS: Record<string, string> = {
  trend: '📈',
  celeb: '⭐',
  product: '🍪',
  event: '🎉',
};

export default function FuturesPage() {
  const { user, isLoggedIn, sendOtp, verifyOtp, updateCoins, addPrediction } = useAuth();
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [selectedPrediction, setSelectedPrediction] = useState<Prediction | null>(null);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [betAmount, setBetAmount] = useState(100);
  const [userBets, setUserBets] = useState<Record<string, { optionId: string; amount: number }>>({});

  useEffect(() => {
    setUserBets(getPredictionBets());
  }, []);

  const getTimeRemaining = (endDate: number) => {
    const diff = endDate - Date.now();
    if (diff <= 0) return '마감됨';

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

    if (days > 0) return `${days}일 ${hours}시간 남음`;
    return `${hours}시간 남음`;
  };

  const handleBet = () => {
    if (!isLoggedIn) {
      setShowLoginModal(true);
      return;
    }

    if (!selectedPrediction || !selectedOption) return;
    if (!user || user.coins < betAmount) {
      alert('코인이 부족합니다!');
      return;
    }

    const option = selectedPrediction.options.find(o => o.id === selectedOption);
    if (!option) return;

    updateCoins(-betAmount);
    savePredictionBet(selectedPrediction.id, selectedOption, betAmount);

    addPrediction({
      predictionId: selectedPrediction.id,
      optionId: selectedOption,
      betAmount,
      createdAt: Date.now(),
      result: 'pending',
    });

    setUserBets(prev => ({
      ...prev,
      [selectedPrediction.id]: { optionId: selectedOption, amount: betAmount }
    }));

    setSelectedPrediction(null);
    setSelectedOption(null);
    setBetAmount(100);
  };

  return (
    <div className="px-4 py-4">
      <div className="mb-6">
        <h1 className="text-xl font-bold text-white mb-1">선물시장</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          두쫀쿠 트렌드를 예측하고 코인을 획득하세요!
        </p>
      </div>
      {isLoggedIn && (
        <div className="card mb-4 flex items-center justify-between">
          <div>
            <div className="text-xs text-[var(--text-tertiary)]">보유 코인</div>
            <div className="text-lg font-bold text-[var(--accent-warning)]">
              {user?.coins.toLocaleString()}🪙
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-[var(--text-tertiary)]">예측 참여</div>
            <div className="text-lg font-bold text-white">
              {user?.predictions.length || 0}회
            </div>
          </div>
        </div>
      )}
      <div className="space-y-4">
        {PREDICTIONS.map((prediction) => {
          const userBet = userBets[prediction.id];
          const hasParticipated = !!userBet;

          return (
            <div key={prediction.id} className="card">
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-2">
                  <span className="text-lg">{CATEGORY_ICONS[prediction.category]}</span>
                  <span className="text-xs px-2 py-0.5 rounded-full bg-[var(--card-border)] text-[var(--text-secondary)]">
                    {prediction.category === 'trend' && '트렌드'}
                    {prediction.category === 'celeb' && '셀럽'}
                    {prediction.category === 'product' && '제품'}
                    {prediction.category === 'event' && '이벤트'}
                  </span>
                </div>
                <div className="flex items-center gap-1 text-xs text-[var(--text-tertiary)]">
                  <Clock size={12} />
                  {getTimeRemaining(prediction.endDate)}
                </div>
              </div>
              <h3 className="font-semibold text-white mb-2">{prediction.question}</h3>
              <p className="text-sm text-[var(--text-secondary)] mb-4">{prediction.description}</p>

              <div className="space-y-2 mb-4">
                {prediction.options.map((option) => {
                  const isSelected = userBet?.optionId === option.id;
                  const percentage = prediction.totalParticipants > 0
                    ? (option.participants / prediction.totalParticipants) * 100
                    : 0;

                  return (
                    <div
                      key={option.id}
                      className={`relative overflow-hidden rounded-xl border transition-all ${
                        isSelected
                          ? 'border-[var(--accent-primary)] bg-[rgba(49,130,246,0.1)]'
                          : 'border-[var(--card-border)] bg-[var(--background)]'
                      }`}
                    >
                      <div
                        className="absolute inset-y-0 left-0 bg-[var(--card-border)] opacity-30"
                        style={{ width: `${percentage}%` }}
                      />
                      <div className="relative flex items-center justify-between p-3">
                        <div className="flex items-center gap-2">
                          {isSelected && (
                            <div className="w-2 h-2 rounded-full bg-[var(--accent-primary)]" />
                          )}
                          <span className={`text-sm font-medium ${isSelected ? 'text-[var(--accent-primary)]' : 'text-white'}`}>
                            {option.text}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-xs text-[var(--text-tertiary)]">
                            {option.participants.toLocaleString()}명
                          </span>
                          <span className="text-sm font-medium text-[var(--accent-warning)]">
                            x{option.odds.toFixed(1)}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1 text-xs text-[var(--text-tertiary)]">
                  <Users size={12} />
                  {prediction.totalParticipants.toLocaleString()}명 참여
                </div>
                {hasParticipated ? (
                  <div className="flex items-center gap-2 text-sm">
                    <span className="text-[var(--accent-success)]">참여완료</span>
                    <span className="text-[var(--accent-warning)]">
                      {userBet.amount}🪙 베팅
                    </span>
                  </div>
                ) : (
                  <button
                    onClick={() => {
                      if (!isLoggedIn) {
                        setShowLoginModal(true);
                        return;
                      }
                      setSelectedPrediction(prediction);
                    }}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-[var(--accent-primary)] text-white hover:opacity-90 transition-opacity"
                  >
                    예측하기
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {selectedPrediction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/70"
            onClick={() => {
              setSelectedPrediction(null);
              setSelectedOption(null);
            }}
          />
          <div className="relative w-[90%] max-w-[360px] bg-[var(--card-bg)] rounded-2xl p-6 border border-[var(--card-border)]">
            <h3 className="font-semibold text-white mb-4">{selectedPrediction.question}</h3>
            <div className="space-y-2 mb-6">
              {selectedPrediction.options.map((option) => (
                <button
                  key={option.id}
                  onClick={() => setSelectedOption(option.id)}
                  className={`w-full flex items-center justify-between p-3 rounded-xl border transition-all ${
                    selectedOption === option.id
                      ? 'border-[var(--accent-primary)] bg-[rgba(49,130,246,0.1)]'
                      : 'border-[var(--card-border)] hover:border-[var(--text-tertiary)]'
                  }`}
                >
                  <span className="text-sm text-white">{option.text}</span>
                  <span className="text-sm font-medium text-[var(--accent-warning)]">
                    x{option.odds.toFixed(1)}
                  </span>
                </button>
              ))}
            </div>
            <div className="mb-4">
              <div className="text-sm text-[var(--text-secondary)] mb-2">베팅 금액</div>
              <div className="flex gap-2">
                {[100, 500, 1000].map((amount) => (
                  <button
                    key={amount}
                    onClick={() => setBetAmount(amount)}
                    className={`flex-1 py-2 text-sm font-medium rounded-lg transition-colors ${
                      betAmount === amount
                        ? 'bg-[var(--accent-primary)] text-white'
                        : 'bg-[var(--card-border)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {amount}🪙
                  </button>
                ))}
              </div>
            </div>
            {selectedOption && (
              <div className="mb-4 p-3 rounded-xl bg-[var(--background)]">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[var(--text-secondary)]">예상 수익</span>
                  <span className="font-medium text-[var(--accent-success)]">
                    {(betAmount * (selectedPrediction.options.find(o => o.id === selectedOption)?.odds || 1)).toLocaleString()}🪙
                  </span>
                </div>
              </div>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setSelectedPrediction(null);
                  setSelectedOption(null);
                }}
                className="flex-1 py-3 rounded-xl font-medium bg-[var(--card-border)] text-[var(--text-secondary)]"
              >
                취소
              </button>
              <button
                onClick={handleBet}
                disabled={!selectedOption || (user?.coins || 0) < betAmount}
                className="flex-1 py-3 rounded-xl font-medium bg-[var(--accent-primary)] text-white disabled:opacity-50"
              >
                베팅하기
              </button>
            </div>
          </div>
        </div>
      )}
      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onSendOtp={sendOtp}
        onVerifyOtp={verifyOtp}
      />
    </div>
  );
}
