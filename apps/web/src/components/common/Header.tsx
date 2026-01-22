'use client';

import { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { LoginModal } from './LoginModal';
import { Coins, Loader2 } from 'lucide-react';
import Link from 'next/link';
import Image from 'next/image';

export function Header() {
  const { user, isLoggedIn, isLoading, sendOtp, verifyOtp } = useAuth();
  const [showLoginModal, setShowLoginModal] = useState(false);

  const renderAuthSection = () => {
    if (isLoading) {
      return (
        <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--card-bg)] border border-[var(--card-border)]">
          <Loader2 size={16} className="text-[var(--text-tertiary)] animate-spin" />
          <div className="w-12 h-4 bg-[var(--card-border)] rounded animate-pulse" />
        </div>
      );
    }

    if (isLoggedIn) {
      return (
        <Link
          href="/profile"
          className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-amber-500/20 to-yellow-500/20 border border-amber-500/30 hover:border-amber-500/50 transition-colors"
        >
          <Coins size={16} className="text-amber-400" />
          <span className="text-sm font-semibold text-amber-400">
            {user?.coins.toLocaleString()}
          </span>
        </Link>
      );
    }

    return (
      <button
        onClick={() => setShowLoginModal(true)}
        className="text-sm text-[var(--text-secondary)] hover:text-white transition-colors bg-[var(--card-bg)] px-4 py-2 rounded-lg border border-[var(--card-border)] cursor-pointer"
      >
        로그인
      </button>
    );
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[var(--background)]/80 backdrop-blur-md">
        <div className="flex items-center justify-between px-4 h-20">
          <Link href="/">
            <Image
              src="/djjk-logo.png"
              alt="DJJK"
              width={48}
              height={48}
              priority
            />
          </Link>
          {renderAuthSection()}
        </div>
      </header>
      <LoginModal
        isOpen={showLoginModal}
        onClose={() => setShowLoginModal(false)}
        onSendOtp={sendOtp}
        onVerifyOtp={verifyOtp}
      />
    </>
  );
}
