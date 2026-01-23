"use client";

import { ChevronRight, Loader2, LogOut } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { LoginModal } from "@/components/common/LoginModal";
import { useAuth } from "@/hooks/useAuth";

export default function ProfilePage() {
  const { user, isLoggedIn, isLoading, logout, sendOtp, verifyOtp } = useAuth();
  const router = useRouter();
  const [showLoginModal, setShowLoginModal] = useState(false);

  if (isLoading) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center px-4 py-4">
        <Loader2
          className="animate-spin text-[var(--text-tertiary)]"
          size={32}
        />
      </div>
    );
  }

  if (!(isLoggedIn && user)) {
    return (
      <div className="px-4 py-4">
        <div className="flex min-h-[60vh] flex-col items-center justify-center">
          <div className="mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-[var(--card-border)]">
            <span className="text-3xl text-[var(--text-tertiary)]">?</span>
          </div>
          <h2 className="mb-2 font-bold text-white text-xl">
            로그인이 필요합니다
          </h2>
          <p className="mb-6 text-center text-[var(--text-secondary)] text-sm">
            로그인하고 두쫀쿠 투자를 시작하세요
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
      <div className="mb-6">
        <h1 className="mb-1 font-bold text-white text-xl">프로필</h1>
        <p className="text-[var(--text-secondary)] text-sm">
          내 계정 정보를 확인하세요
        </p>
      </div>
      <div className="card mb-4">
        <div className="mb-4 flex items-center gap-4">
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--accent-primary)]">
            <span className="font-bold text-white text-xl">
              {user.nickname.charAt(0)}
            </span>
          </div>
          <div>
            <h2 className="font-bold text-lg text-white">{user.nickname}</h2>
            <p className="text-[var(--text-tertiary)] text-sm">
              예측 {user.predictions?.length || 0}회 참여
            </p>
          </div>
        </div>
        <div className="flex items-center justify-between border-[var(--card-border)] border-t pt-4">
          <div>
            <div className="mb-1 text-[var(--text-tertiary)] text-xs">
              보유 코인
            </div>
            <div className="font-bold text-2xl text-white">
              {user.coins.toLocaleString()}
            </div>
          </div>
          <div className="text-right">
            <div className="mb-1 text-[var(--text-tertiary)] text-xs">
              보유 종목
            </div>
            <div className="font-bold text-2xl text-white">
              {user.portfolio?.length || 0}개
            </div>
          </div>
        </div>
      </div>
      <div className="card mb-4 overflow-hidden p-0">
        <Link
          className="flex items-center justify-between border-[var(--card-border)] border-b px-4 py-4 transition-colors hover:bg-[var(--divider)]"
          href="/portfolio"
        >
          <span className="text-[var(--text-secondary)]">내 포트폴리오</span>
          <ChevronRight className="text-[var(--text-tertiary)]" size={18} />
        </Link>
        <Link
          className="flex items-center justify-between px-4 py-4 transition-colors hover:bg-[var(--divider)]"
          href="/leaderboard"
        >
          <span className="text-[var(--text-secondary)]">랭킹</span>
          <ChevronRight className="text-[var(--text-tertiary)]" size={18} />
        </Link>
      </div>
      <button
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-[var(--card-border)] py-3 text-[var(--text-tertiary)] transition-colors hover:bg-[var(--divider)]"
        onClick={() => {
          logout();
          router.push("/");
        }}
      >
        <LogOut size={18} />
        <span>로그아웃</span>
      </button>
    </div>
  );
}
