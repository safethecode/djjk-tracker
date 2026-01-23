"use client";

import { Crown, Loader2, Medal } from "lucide-react";
import { useMemo, useState } from "react";
import useSWR from "swr";
import { useAuth } from "@/hooks/useAuth";
import type { LeaderboardEntry } from "@/types";

type SortBy = "score" | "accuracy" | "predictions";

const fetcher = (url: string) => fetch(url).then((res) => res.json());

export default function LeaderboardPage() {
  const { user, isLoggedIn } = useAuth();
  const [sortBy, setSortBy] = useState<SortBy>("score");

  const { data, isLoading, error } = useSWR<{
    success: boolean;
    data: LeaderboardEntry[];
    hasResults: boolean;
  }>("/api/leaderboard", fetcher, { refreshInterval: 60_000 });

  const leaderboard = data?.success ? data.data : [];
  const hasResults = data?.hasResults ?? false;

  const sortedLeaderboard = useMemo(() => {
    const sorted = [...leaderboard];
    switch (sortBy) {
      case "score":
        sorted.sort((a, b) => b.score - a.score);
        break;
      case "accuracy":
        sorted.sort((a, b) => b.accuracy - a.accuracy);
        break;
      case "predictions":
        sorted.sort((a, b) => b.correctPredictions - a.correctPredictions);
        break;
    }
    return sorted.map((entry, index) => ({ ...entry, rank: index + 1 }));
  }, [sortBy, leaderboard]);

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown className="text-[#FFD700]" size={20} />;
      case 2:
        return <Medal className="text-[#C0C0C0]" size={20} />;
      case 3:
        return <Medal className="text-[#CD7F32]" size={20} />;
      default:
        return (
          <span className="w-5 text-center font-medium text-[var(--text-tertiary)] text-sm">
            {rank}
          </span>
        );
    }
  };

  const myRankEntry = useMemo(() => {
    if (!(isLoggedIn && user)) {
      return null;
    }
    return sortedLeaderboard.find((entry) => entry.userId === user.id);
  }, [user, isLoggedIn, sortedLeaderboard]);

  const myStats = useMemo(() => {
    if (!(isLoggedIn && user)) {
      return null;
    }
    if (myRankEntry) {
      return myRankEntry;
    }

    const wins = user.predictions.filter((p) => p.result === "win").length;
    const total = user.predictions.length;
    return {
      userId: user.id,
      nickname: user.nickname,
      score: 0,
      correctPredictions: wins,
      totalPredictions: total,
      accuracy: total > 0 ? Math.round((wins / total) * 1000) / 10 : 0,
      rank: sortedLeaderboard.length + 1,
      badges: user.badges,
    };
  }, [user, isLoggedIn, myRankEntry, sortedLeaderboard]);

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-[var(--accent-primary)]" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="px-4 py-8 text-center">
        <p className="text-[var(--text-secondary)]">
          랭킹을 불러오는데 실패했습니다
        </p>
      </div>
    );
  }

  return (
    <div className="px-4 py-4">
      <div className="mb-6 flex items-center gap-3">
        <h1 className="font-bold text-white text-xl">예측왕 랭킹</h1>
        <p className="text-[var(--text-secondary)] text-sm">
          이번 달 최고의 예측러는?
        </p>
      </div>
      {isLoggedIn && user && (
        <div className="card mb-4 border-[var(--accent-primary)]">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--accent-primary)] font-bold text-white">
              {user.nickname.charAt(0)}
            </div>
            <div className="flex-1">
              <div className="font-semibold text-white">{user.nickname}</div>
              <div className="text-[var(--text-secondary)] text-xs">
                {hasResults && myRankEntry
                  ? `${myRankEntry.rank}위`
                  : "결과 대기 중"}
              </div>
            </div>
            <div className="text-right">
              {hasResults && myStats ? (
                <>
                  <div className="font-bold text-[var(--accent-warning)]">
                    {myStats.score.toLocaleString()}점
                  </div>
                  <div className="text-[var(--text-tertiary)] text-xs">
                    적중률 {myStats.accuracy.toFixed(1)}%
                  </div>
                </>
              ) : (
                <>
                  <div className="font-bold text-[var(--text-secondary)]">
                    {user.predictions.length}회 참여
                  </div>
                  <div className="text-[var(--text-tertiary)] text-xs">
                    결과 발표 후 공개
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}
      <div className="mb-4 flex gap-2">
        {[
          { value: "score", label: "총점" },
          { value: "accuracy", label: "적중률" },
          { value: "predictions", label: "적중 수" },
        ].map((option) => {
          return (
            <button
              className={`flex items-center gap-1.5 rounded-lg border border-[var(--card-border)] px-3 py-2 font-medium text-sm transition-colors ${
                sortBy === option.value
                  ? "bg-white text-black"
                  : "bg-[var(--card-bg)] text-[var(--text-secondary)]"
              }`}
              key={option.value}
              onClick={() => setSortBy(option.value as SortBy)}
            >
              {option.label}
            </button>
          );
        })}
      </div>
      {hasResults ? (
        sortedLeaderboard.length === 0 ? (
          <div className="card py-8 text-center">
            <p className="text-[var(--text-secondary)]">
              아직 예측에 참여한 유저가 없습니다
            </p>
            <p className="mt-2 text-[var(--text-tertiary)] text-xs">
              첫 번째 예측왕이 되어보세요!
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {sortedLeaderboard.map((entry) => (
              <div
                className={`card flex items-center gap-3 ${
                  entry.rank <= 3 ? "border-[var(--accent-warning)]/30" : ""
                } ${entry.userId === user?.id ? "bg-[var(--accent-primary)]/10" : ""}`}
                key={entry.userId}
              >
                <div className="flex w-8 justify-center">
                  {getRankIcon(entry.rank)}
                </div>
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[var(--card-border)] font-medium text-white">
                  {entry.nickname.charAt(0)}
                </div>

                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="truncate font-medium text-white">
                      {entry.nickname}
                    </span>
                    {entry.badges.slice(0, 1).map((badge) => (
                      <span key={badge.id} title={badge.name}>
                        {badge.icon}
                      </span>
                    ))}
                  </div>
                  <div className="text-[var(--text-tertiary)] text-xs">
                    {entry.correctPredictions}/{entry.totalPredictions} 적중
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-bold text-white">
                    {entry.score.toLocaleString()}
                  </div>
                  <div className="text-[var(--accent-success)] text-xs">
                    {entry.accuracy.toFixed(1)}%
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : (
        <div className="card py-12 text-center">
          <p className="font-medium text-[var(--text-secondary)]">
            랭킹 비공개
          </p>
          <p className="mt-2 text-[var(--text-tertiary)] text-xs">
            예측 결과 발표 후 공개됩니다
          </p>
        </div>
      )}
      <div className="mt-6 text-center">
        <p className="text-[var(--text-tertiary)] text-xs">
          매월 1일 00:00 랭킹 초기화
        </p>
      </div>
    </div>
  );
}
