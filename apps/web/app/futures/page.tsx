"use client";

import { Clock, Loader2, Users } from "lucide-react";
import { useState } from "react";
import useSWR from "swr";
import { LoginModal } from "@/components/common/LoginModal";
import { useAuth } from "@/hooks/useAuth";
import type { Prediction } from "@/types";

const CATEGORY_ICONS: Record<string, string> = {
  trend: "📈",
  celeb: "⭐",
  product: "🍪",
  event: "🎉",
};

interface UserBet {
  id: string;
  predictionId: string;
  optionId: string;
  amount: number;
  result: string;
  payout: number | null;
  createdAt: number;
  prediction: {
    question: string;
    status: string;
    endDate: number;
  } | null;
  option: {
    text: string;
    odds: number;
  } | null;
}

const fetcher = (url: string) => fetch(url).then((res) => res.json());

const authFetcher = async ([url, token]: [string, string]) => {
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
  });
  return res.json();
};

export default function FuturesPage() {
  const { user, isLoggedIn, sendOtp, verifyOtp, setCoinsLocal, getToken } =
    useAuth();
  const [showLoginModal, setShowLoginModal] = useState(false);
  const [selectedPrediction, setSelectedPrediction] =
    useState<Prediction | null>(null);
  const [selectedOption, setSelectedOption] = useState<string | null>(null);
  const [betAmount, setBetAmount] = useState(100);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    data: predictionsData,
    error: predictionsError,
    isLoading: predictionsLoading,
    mutate: mutatePredictions,
  } = useSWR<{
    success: boolean;
    data: Prediction[];
  }>("/api/predictions", fetcher, { refreshInterval: 30_000 });

  const token = isLoggedIn ? getToken() : null;
  const { data: userBetsData, mutate: mutateUserBets } = useSWR<{
    success: boolean;
    data: UserBet[];
  }>(isLoggedIn && token ? ["/api/predictions/my", token] : null, authFetcher);

  const predictions = predictionsData?.success ? predictionsData.data : [];
  const userBets = userBetsData?.success ? userBetsData.data : [];

  const userBetsMap = userBets.reduce(
    (acc, bet) => {
      acc[bet.predictionId] = { optionId: bet.optionId, amount: bet.amount };
      return acc;
    },
    {} as Record<string, { optionId: string; amount: number }>
  );

  const getTimeRemaining = (endDate: number) => {
    const diff = endDate - Date.now();
    if (diff <= 0) {
      return "마감됨";
    }

    const days = Math.floor(diff / (1000 * 60 * 60 * 24));
    const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));

    if (days > 0) {
      return `${days}일 ${hours}시간 남음`;
    }
    return `${hours}시간 남음`;
  };

  const handleBet = async () => {
    if (!isLoggedIn) {
      setShowLoginModal(true);
      return;
    }

    if (!(selectedPrediction && selectedOption)) {
      return;
    }
    if (!user || user.coins < betAmount) {
      alert("코인이 부족합니다!");
      return;
    }

    const option = selectedPrediction.options.find(
      (o) => o.id === selectedOption
    );
    if (!option) {
      return;
    }

    setIsSubmitting(true);

    try {
      const token = getToken();
      const response = await fetch("/api/predictions/bet", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          predictionId: selectedPrediction.id,
          optionId: selectedOption,
          amount: betAmount,
        }),
      });

      const result = await response.json();

      if (!result.success) {
        alert(result.error || "베팅에 실패했습니다");
        return;
      }

      if (result.data?.remainingCoins !== undefined) {
        setCoinsLocal(result.data.remainingCoins);
      }

      mutateUserBets();
      mutatePredictions();

      setSelectedPrediction(null);
      setSelectedOption(null);
      setBetAmount(100);
    } catch (error) {
      console.error("Bet error:", error);
      alert("베팅 처리 중 오류가 발생했습니다");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (predictionsLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--accent-primary)]" />
      </div>
    );
  }

  if (predictionsError) {
    return (
      <div className="px-4 py-8 text-center">
        <p className="text-[var(--text-secondary)]">
          예측 데이터를 불러오는데 실패했습니다
        </p>
      </div>
    );
  }

  return (
    <div className="px-4 py-4">
      <div className="mb-6">
        <h1 className="mb-1 font-bold text-white text-xl">선물시장</h1>
        <p className="text-[var(--text-secondary)] text-sm">
          두쫀쿠 트렌드를 예측하고 코인을 획득하세요!
        </p>
      </div>
      {isLoggedIn && (
        <div className="card mb-4 flex items-center justify-between">
          <div>
            <div className="text-[var(--text-tertiary)] text-xs">보유 코인</div>
            <div className="font-bold text-[var(--accent-warning)] text-lg">
              {user?.coins.toLocaleString()}🪙
            </div>
          </div>
          <div className="text-right">
            <div className="text-[var(--text-tertiary)] text-xs">예측 참여</div>
            <div className="font-bold text-lg text-white">
              {userBets.length || user?.predictions.length || 0}회
            </div>
          </div>
        </div>
      )}

      {predictions.length === 0 ? (
        <div className="card py-8 text-center">
          <p className="text-[var(--text-secondary)]">
            현재 진행 중인 예측이 없습니다
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {predictions.map((prediction) => {
            const userBet = userBetsMap[prediction.id];
            const hasParticipated = !!userBet;

            return (
              <div className="card" key={prediction.id}>
                <div className="mb-3 flex items-start justify-between">
                  <div className="flex items-center gap-2">
                    <span className="text-lg">
                      {CATEGORY_ICONS[prediction.category]}
                    </span>
                    <span className="rounded-full bg-[var(--card-border)] px-2 py-0.5 text-[var(--text-secondary)] text-xs">
                      {prediction.category === "trend" && "트렌드"}
                      {prediction.category === "celeb" && "셀럽"}
                      {prediction.category === "product" && "제품"}
                      {prediction.category === "event" && "이벤트"}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 text-[var(--text-tertiary)] text-xs">
                    <Clock size={12} />
                    {getTimeRemaining(prediction.endDate)}
                  </div>
                </div>
                <h3 className="mb-2 font-semibold text-white">
                  {prediction.question}
                </h3>
                <p className="mb-4 text-[var(--text-secondary)] text-sm">
                  {prediction.description}
                </p>

                <div className="mb-4 space-y-2">
                  {prediction.options.map((option) => {
                    const isSelected = userBet?.optionId === option.id;
                    const percentage =
                      prediction.totalParticipants > 0
                        ? (option.participants / prediction.totalParticipants) *
                          100
                        : 0;

                    return (
                      <div
                        className={`relative overflow-hidden rounded-xl border transition-all ${
                          isSelected
                            ? "border-[var(--accent-primary)] bg-[rgba(49,130,246,0.1)]"
                            : "border-[var(--card-border)] bg-[var(--background)]"
                        }`}
                        key={option.id}
                      >
                        <div
                          className="absolute inset-y-0 left-0 bg-[var(--card-border)] opacity-30"
                          style={{ width: `${percentage}%` }}
                        />
                        <div className="relative flex items-center justify-between p-3">
                          <div className="flex items-center gap-2">
                            {isSelected && (
                              <div className="h-2 w-2 rounded-full bg-[var(--accent-primary)]" />
                            )}
                            <span
                              className={`font-medium text-sm ${isSelected ? "text-[var(--accent-primary)]" : "text-white"}`}
                            >
                              {option.text}
                            </span>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className="text-[var(--text-tertiary)] text-xs">
                              {option.participants.toLocaleString()}명
                            </span>
                            <span className="font-medium text-[var(--accent-warning)] text-sm">
                              x{option.odds.toFixed(1)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1 text-[var(--text-tertiary)] text-xs">
                    <Users size={12} />
                    {prediction.totalParticipants.toLocaleString()}명 참여
                  </div>
                  {hasParticipated ? (
                    <div className="flex items-center gap-2 text-sm">
                      <span className="text-[var(--accent-success)]">
                        참여완료
                      </span>
                      <span className="text-[var(--accent-warning)]">
                        {userBet.amount}🪙 베팅
                      </span>
                    </div>
                  ) : (
                    <button
                      className="rounded-lg bg-[var(--accent-primary)] px-4 py-2 font-medium text-sm text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                      disabled={prediction.status !== "active"}
                      onClick={() => {
                        if (!isLoggedIn) {
                          setShowLoginModal(true);
                          return;
                        }
                        setSelectedPrediction(prediction);
                      }}
                    >
                      {prediction.status === "active" ? "예측하기" : "마감됨"}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {selectedPrediction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div
            className="absolute inset-0 bg-black/70"
            onClick={() => {
              setSelectedPrediction(null);
              setSelectedOption(null);
            }}
          />
          <div className="relative w-[90%] max-w-[360px] rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6">
            <h3 className="mb-4 font-semibold text-white">
              {selectedPrediction.question}
            </h3>
            <div className="mb-6 space-y-2">
              {selectedPrediction.options.map((option) => (
                <button
                  className={`flex w-full items-center justify-between rounded-xl border p-3 transition-all ${
                    selectedOption === option.id
                      ? "border-[var(--accent-primary)] bg-[rgba(49,130,246,0.1)]"
                      : "border-[var(--card-border)] hover:border-[var(--text-tertiary)]"
                  }`}
                  key={option.id}
                  onClick={() => setSelectedOption(option.id)}
                >
                  <span className="text-sm text-white">{option.text}</span>
                  <span className="font-medium text-[var(--accent-warning)] text-sm">
                    x{option.odds.toFixed(1)}
                  </span>
                </button>
              ))}
            </div>
            <div className="mb-4">
              <div className="mb-2 text-[var(--text-secondary)] text-sm">
                베팅 금액
              </div>
              <div className="flex gap-2">
                {[100, 500, 1000].map((amount) => (
                  <button
                    className={`flex-1 rounded-lg py-2 font-medium text-sm transition-colors ${
                      betAmount === amount
                        ? "bg-[var(--accent-primary)] text-white"
                        : "bg-[var(--card-border)] text-[var(--text-secondary)]"
                    }`}
                    key={amount}
                    onClick={() => setBetAmount(amount)}
                  >
                    {amount}🪙
                  </button>
                ))}
              </div>
            </div>
            {selectedOption && (
              <div className="mb-4 rounded-xl bg-[var(--background)] p-3">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[var(--text-secondary)]">
                    예상 수익
                  </span>
                  <span className="font-medium text-[var(--accent-success)]">
                    {(
                      betAmount *
                      (selectedPrediction.options.find(
                        (o) => o.id === selectedOption
                      )?.odds || 1)
                    ).toLocaleString()}
                    🪙
                  </span>
                </div>
              </div>
            )}
            <div className="flex gap-2">
              <button
                className="flex-1 rounded-xl bg-[var(--card-border)] py-3 font-medium text-[var(--text-secondary)] disabled:opacity-50"
                disabled={isSubmitting}
                onClick={() => {
                  setSelectedPrediction(null);
                  setSelectedOption(null);
                }}
              >
                취소
              </button>
              <button
                className="flex flex-1 items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] py-3 font-medium text-white disabled:opacity-50"
                disabled={
                  !selectedOption ||
                  (user?.coins || 0) < betAmount ||
                  isSubmitting
                }
                onClick={handleBet}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="animate-spin" size={16} />
                    처리 중...
                  </>
                ) : (
                  "베팅하기"
                )}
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
