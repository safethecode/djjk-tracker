"use client";

import { Coins, Loader2 } from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { useAuth } from "@/hooks/useAuth";
import { LoginModal } from "./LoginModal";

export function Header() {
  const { user, isLoggedIn, isLoading, sendOtp, verifyOtp } = useAuth();
  const [showLoginModal, setShowLoginModal] = useState(false);

  const renderAuthSection = () => {
    if (isLoading) {
      return (
        <div className="flex items-center gap-2 rounded-full border border-[var(--card-border)] bg-[var(--card-bg)] px-3 py-1.5">
          <Loader2
            className="animate-spin text-[var(--text-tertiary)]"
            size={16}
          />
          <div className="h-4 w-12 animate-pulse rounded bg-[var(--card-border)]" />
        </div>
      );
    }

    if (isLoggedIn) {
      return (
        <Link
          className="flex items-center gap-2 rounded-full border border-amber-500/30 bg-gradient-to-r from-amber-500/20 to-yellow-500/20 px-3 py-1.5 transition-colors hover:border-amber-500/50"
          href="/profile"
        >
          <Coins className="text-amber-400" size={16} />
          <span className="font-semibold text-amber-400 text-sm">
            {user?.coins.toLocaleString()}
          </span>
        </Link>
      );
    }

    return (
      <button
        className="cursor-pointer rounded-lg border border-[var(--card-border)] bg-[var(--card-bg)] px-4 py-2 text-[var(--text-secondary)] text-sm transition-colors hover:text-white"
        onClick={() => setShowLoginModal(true)}
      >
        로그인
      </button>
    );
  };

  return (
    <>
      <header className="sticky top-0 z-40 bg-[var(--background)]/80 backdrop-blur-md">
        <div className="flex h-20 items-center justify-between px-4">
          <Link href="/">
            <Image
              alt="DJJK"
              height={48}
              priority
              src="/djjk-logo.png"
              width={48}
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
