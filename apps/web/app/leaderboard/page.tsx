'use client';

import { useState, useMemo } from 'react';
import { Trophy, Medal, Target, TrendingUp, Crown } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import type { LeaderboardEntry } from '@/types';

const MOCK_LEADERBOARD: LeaderboardEntry[] = [
  {
    userId: '1',
    nickname: '쿠키예측왕',
    score: 28500,
    correctPredictions: 23,
    totalPredictions: 25,
    accuracy: 92,
    rank: 1,
    badges: [{ id: 'master', name: '예측마스터', icon: '👑', earnedAt: Date.now() }],
  },
  {
    userId: '2',
    nickname: '두쫀쿠러버',
    score: 24200,
    correctPredictions: 19,
    totalPredictions: 23,
    accuracy: 82.6,
    rank: 2,
    badges: [{ id: 'streak', name: '5연승', icon: '🔥', earnedAt: Date.now() }],
  },
  {
    userId: '3',
    nickname: '달콤투자자',
    score: 21800,
    correctPredictions: 17,
    totalPredictions: 22,
    accuracy: 77.3,
    rank: 3,
    badges: [{ id: 'early', name: '얼리어답터', icon: '🚀', earnedAt: Date.now() }],
  },
  {
    userId: '4',
    nickname: '쫀득마니아',
    score: 18900,
    correctPredictions: 15,
    totalPredictions: 20,
    accuracy: 75,
    rank: 4,
    badges: [],
  },
  {
    userId: '5',
    nickname: '트렌드헌터',
    score: 16500,
    correctPredictions: 14,
    totalPredictions: 21,
    accuracy: 66.7,
    rank: 5,
    badges: [],
  },
  {
    userId: '6',
    nickname: '쿠키콜렉터',
    score: 14200,
    correctPredictions: 12,
    totalPredictions: 18,
    accuracy: 66.7,
    rank: 6,
    badges: [],
  },
  {
    userId: '7',
    nickname: '디저트분석가',
    score: 12800,
    correctPredictions: 11,
    totalPredictions: 17,
    accuracy: 64.7,
    rank: 7,
    badges: [],
  },
  {
    userId: '8',
    nickname: '맛집탐험가',
    score: 11500,
    correctPredictions: 10,
    totalPredictions: 16,
    accuracy: 62.5,
    rank: 8,
    badges: [],
  },
  {
    userId: '9',
    nickname: '쿠키신규러',
    score: 9800,
    correctPredictions: 8,
    totalPredictions: 14,
    accuracy: 57.1,
    rank: 9,
    badges: [{ id: 'newbie', name: '신규 투자자', icon: '🍪', earnedAt: Date.now() }],
  },
  {
    userId: '10',
    nickname: '베이킹마스터',
    score: 8200,
    correctPredictions: 7,
    totalPredictions: 13,
    accuracy: 53.8,
    rank: 10,
    badges: [],
  },
];

type SortBy = 'score' | 'accuracy' | 'predictions';

export default function LeaderboardPage() {
  const { user, isLoggedIn } = useAuth();
  const [sortBy, setSortBy] = useState<SortBy>('score');

  const sortedLeaderboard = useMemo(() => {
    const sorted = [...MOCK_LEADERBOARD];
    switch (sortBy) {
      case 'score':
        sorted.sort((a, b) => b.score - a.score);
        break;
      case 'accuracy':
        sorted.sort((a, b) => b.accuracy - a.accuracy);
        break;
      case 'predictions':
        sorted.sort((a, b) => b.correctPredictions - a.correctPredictions);
        break;
    }
    return sorted.map((entry, index) => ({ ...entry, rank: index + 1 }));
  }, [sortBy]);

  const getRankIcon = (rank: number) => {
    switch (rank) {
      case 1:
        return <Crown size={20} className="text-[#FFD700]" />;
      case 2:
        return <Medal size={20} className="text-[#C0C0C0]" />;
      case 3:
        return <Medal size={20} className="text-[#CD7F32]" />;
      default:
        return <span className="text-sm font-medium text-[var(--text-tertiary)] w-5 text-center">{rank}</span>;
    }
  };

  const myRank = useMemo(() => {
    if (!isLoggedIn || !user) return null;
    return {
      ...user,
      score: user.coins,
      correctPredictions: user.predictions.filter(p => p.result === 'win').length,
      totalPredictions: user.predictions.length,
      accuracy: user.predictions.length > 0
        ? (user.predictions.filter(p => p.result === 'win').length / user.predictions.length) * 100
        : 0,
      rank: 99,
    };
  }, [user, isLoggedIn]);

  return (
    <div className="px-4 py-4">
      <div className="flex items-center gap-3 mb-6">
        <Trophy size={24} className="text-[var(--accent-warning)]" />
        <div>
          <h1 className="text-xl font-bold text-white">예측왕 랭킹</h1>
          <p className="text-sm text-[var(--text-secondary)]">이번 주 최고의 예측러는?</p>
        </div>
      </div>
      {isLoggedIn && myRank && (
        <div className="card mb-4 border-[var(--accent-primary)]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[var(--accent-primary)] flex items-center justify-center text-white font-bold">
              {user?.nickname.charAt(0)}
            </div>
            <div className="flex-1">
              <div className="font-semibold text-white">{user?.nickname}</div>
              <div className="text-xs text-[var(--text-secondary)]">내 순위</div>
            </div>
            <div className="text-right">
              <div className="font-bold text-[var(--accent-warning)]">{myRank.score.toLocaleString()}점</div>
              <div className="text-xs text-[var(--text-tertiary)]">
                적중률 {myRank.accuracy.toFixed(1)}%
              </div>
            </div>
          </div>
        </div>
      )}
      <div className="flex gap-2 mb-4">
        {[
          { value: 'score', label: '총점', icon: Trophy },
          { value: 'accuracy', label: '적중률', icon: Target },
          { value: 'predictions', label: '적중 수', icon: TrendingUp },
        ].map((option) => {
          const Icon = option.icon;
          return (
            <button
              key={option.value}
              onClick={() => setSortBy(option.value as SortBy)}
              className={`flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg transition-colors ${
                sortBy === option.value
                  ? 'bg-[var(--accent-primary)] text-white'
                  : 'bg-[var(--card-bg)] text-[var(--text-secondary)] border border-[var(--card-border)]'
              }`}
            >
              <Icon size={14} />
              {option.label}
            </button>
          );
        })}
      </div>
      <div className="space-y-2">
        {sortedLeaderboard.map((entry) => (
          <div
            key={entry.userId}
            className={`card flex items-center gap-3 ${
              entry.rank <= 3 ? 'border-[var(--accent-warning)]/30' : ''
            }`}
          >
            <div className="w-8 flex justify-center">{getRankIcon(entry.rank)}</div>
            <div className="w-10 h-10 rounded-full bg-[var(--card-border)] flex items-center justify-center text-white font-medium">
              {entry.nickname.charAt(0)}
            </div>

            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-medium text-white truncate">{entry.nickname}</span>
                {entry.badges.slice(0, 1).map((badge) => (
                  <span key={badge.id} title={badge.name}>{badge.icon}</span>
                ))}
              </div>
              <div className="text-xs text-[var(--text-tertiary)]">
                {entry.correctPredictions}/{entry.totalPredictions} 적중
              </div>
            </div>
            <div className="text-right">
              <div className="font-bold text-white">{entry.score.toLocaleString()}</div>
              <div className="text-xs text-[var(--accent-success)]">
                {entry.accuracy.toFixed(1)}%
              </div>
            </div>
          </div>
        ))}
      </div>
      <div className="mt-6 text-center">
        <p className="text-xs text-[var(--text-tertiary)]">
          매주 월요일 00:00 랭킹 초기화
        </p>
      </div>
    </div>
  );
}
