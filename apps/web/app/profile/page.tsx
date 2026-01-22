'use client';

import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { LoginModal } from '@/components/common/LoginModal';
import { LogOut, ChevronRight, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';

export default function ProfilePage() {
  const { user, isLoggedIn, isLoading, logout, sendOtp, verifyOtp } = useAuth();
  const router = useRouter();
  const [showLoginModal, setShowLoginModal] = useState(false);

  if (isLoading) {
    return (
      <div className="px-4 py-4 flex items-center justify-center min-h-[50vh]">
        <Loader2 className="animate-spin text-[var(--text-tertiary)]" size={32} />
      </div>
    );
  }

  if (!isLoggedIn || !user) {
    return (
      <div className="px-4 py-4">
        <div className="flex flex-col items-center justify-center min-h-[60vh]">
          <div className="w-20 h-20 rounded-full bg-[var(--card-border)] flex items-center justify-center mb-4">
            <span className="text-3xl text-[var(--text-tertiary)]">?</span>
          </div>
          <h2 className="text-xl font-bold text-white mb-2">로그인이 필요합니다</h2>
          <p className="text-sm text-[var(--text-secondary)] text-center mb-6">
            로그인하고 두쫀쿠 투자를 시작하세요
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
      <div className="mb-6">
        <h1 className="text-xl font-bold text-white mb-1">프로필</h1>
        <p className="text-sm text-[var(--text-secondary)]">
          내 계정 정보를 확인하세요
        </p>
      </div>
      <div className="card mb-4">
        <div className="flex items-center gap-4 mb-4">
          <div className="w-14 h-14 rounded-full bg-[var(--accent-primary)] flex items-center justify-center">
            <span className="text-white text-xl font-bold">
              {user.nickname.charAt(0)}
            </span>
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">{user.nickname}</h2>
            <p className="text-sm text-[var(--text-tertiary)]">
              예측 {user.predictions?.length || 0}회 참여
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between pt-4 border-t border-[var(--card-border)]">
          <div>
            <div className="text-xs text-[var(--text-tertiary)] mb-1">보유 코인</div>
            <div className="text-2xl font-bold text-white">
              {user.coins.toLocaleString()}
            </div>
          </div>
          <div className="text-right">
            <div className="text-xs text-[var(--text-tertiary)] mb-1">보유 종목</div>
            <div className="text-2xl font-bold text-white">
              {user.portfolio?.length || 0}개
            </div>
          </div>
        </div>
      </div>
      <div className="card p-0 overflow-hidden mb-4">
        <Link
          href="/portfolio"
          className="flex items-center justify-between px-4 py-4 border-b border-[var(--card-border)] hover:bg-[var(--divider)] transition-colors"
        >
          <span className="text-[var(--text-secondary)]">내 포트폴리오</span>
          <ChevronRight size={18} className="text-[var(--text-tertiary)]" />
        </Link>
        <Link
          href="/leaderboard"
          className="flex items-center justify-between px-4 py-4 hover:bg-[var(--divider)] transition-colors"
        >
          <span className="text-[var(--text-secondary)]">랭킹</span>
          <ChevronRight size={18} className="text-[var(--text-tertiary)]" />
        </Link>
      </div>
      <button
        onClick={() => {
          logout();
          router.push('/');
        }}
        className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-[var(--card-border)] text-[var(--text-tertiary)] hover:bg-[var(--divider)] transition-colors"
      >
        <LogOut size={18} />
        <span>로그아웃</span>
      </button>
    </div>
  );
}
