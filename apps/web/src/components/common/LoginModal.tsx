"use client";

import { ChevronLeft, Loader2, X } from "lucide-react";
import { useState } from "react";

type Step = "phone" | "otp" | "nickname";

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendOtp: (
    phone: string
  ) => Promise<{ success: boolean; error?: string; phone?: string }>;
  onVerifyOtp: (
    phone: string,
    otp: string,
    nickname?: string
  ) => Promise<{
    success: boolean;
    error?: string;
    data?: { isNewUser: boolean };
  }>;
}

export function LoginModal({
  isOpen,
  onClose,
  onSendOtp,
  onVerifyOtp,
}: LoginModalProps) {
  const [step, setStep] = useState<Step>("phone");
  const [phone, setPhone] = useState("");
  const [normalizedPhone, setNormalizedPhone] = useState("");
  const [otp, setOtp] = useState("");
  const [nickname, setNickname] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) {
    return null;
  }

  const formatPhoneInput = (value: string) => {
    const digits = value.replace(/\D/g, "");
    if (digits.length <= 3) {
      return digits;
    }
    if (digits.length <= 7) {
      return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    }
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhone(formatPhoneInput(e.target.value));
    setError("");
  };

  const handleSendOtp = async () => {
    if (phone.replace(/\D/g, "").length < 10) {
      setError("올바른 전화번호를 입력해주세요");
      return;
    }
    setIsLoading(true);
    setError("");
    const result = await onSendOtp(phone);
    setIsLoading(false);
    if (result.success) {
      setNormalizedPhone(result.phone || phone);
      setStep("otp");
    } else {
      setError(result.error || "인증번호 발송 실패");
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length !== 6) {
      setError("6자리 인증번호를 입력해주세요");
      return;
    }
    setIsLoading(true);
    setError("");
    const result = await onVerifyOtp(
      normalizedPhone,
      otp,
      nickname || undefined
    );
    setIsLoading(false);
    if (result.success) {
      if (result.data?.isNewUser) {
        setStep("nickname");
      } else {
        handleClose();
      }
    } else {
      setError(result.error || "인증 실패");
    }
  };

  const handleClose = () => {
    setStep("phone");
    setPhone("");
    setOtp("");
    setNickname("");
    setError("");
    onClose();
  };

  const handleBack = () => {
    setError("");
    if (step === "otp") {
      setStep("phone");
      setOtp("");
    } else if (step === "nickname") {
      handleClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/70" onClick={handleClose} />
      <div className="relative w-[90%] max-w-[360px] rounded-2xl border border-[var(--card-border)] bg-[var(--card-bg)] p-6">
        {step === "phone" && (
          <>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-semibold text-white">로그인</h3>
              <button
                className="-mr-1 p-1 text-[var(--text-tertiary)] transition-colors hover:text-white"
                onClick={handleClose}
              >
                <X size={20} />
              </button>
            </div>
            <p className="mb-6 text-[var(--text-secondary)] text-sm">
              전화번호로 간편하게 시작하세요
            </p>
            <div className="space-y-4">
              <input
                autoFocus
                className="w-full rounded-xl border border-[var(--card-border)] bg-[var(--background)] px-4 py-3 text-white transition-colors placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-primary)] focus:outline-none"
                maxLength={13}
                onChange={handlePhoneChange}
                placeholder="010-0000-0000"
                type="tel"
                value={phone}
              />
              {error && (
                <p className="text-[var(--stock-up)] text-sm">{error}</p>
              )}
              <button
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] py-3 font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isLoading || phone.replace(/\D/g, "").length < 10}
                onClick={handleSendOtp}
              >
                {isLoading ? (
                  <Loader2 className="animate-spin" size={18} />
                ) : (
                  "인증번호 받기"
                )}
              </button>
            </div>
            <p className="mt-4 text-center text-[var(--text-tertiary)] text-xs">
              신규 가입 시 10,000 코인 지급 🍪
            </p>
          </>
        )}

        {step === "otp" && (
          <>
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  className="-ml-1 p-1 text-[var(--text-tertiary)] transition-colors hover:text-white"
                  onClick={handleBack}
                >
                  <ChevronLeft size={20} />
                </button>
                <h3 className="font-semibold text-white">인증번호 입력</h3>
              </div>
              <button
                className="-mr-1 p-1 text-[var(--text-tertiary)] transition-colors hover:text-white"
                onClick={handleClose}
              >
                <X size={20} />
              </button>
            </div>
            <p className="mb-6 text-[var(--text-secondary)] text-sm">
              {phone}로 전송된 6자리 번호
            </p>
            <div className="space-y-4">
              <input
                autoFocus
                className="w-full rounded-xl border border-[var(--card-border)] bg-[var(--background)] px-4 py-4 text-center text-white text-xl tracking-[0.3em] transition-colors placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-primary)] focus:outline-none"
                inputMode="numeric"
                maxLength={6}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, "").slice(0, 6));
                  setError("");
                }}
                placeholder="000000"
                type="text"
                value={otp}
              />
              {error && (
                <p className="text-[var(--stock-up)] text-sm">{error}</p>
              )}
              <button
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[var(--accent-primary)] py-3 font-medium text-white disabled:cursor-not-allowed disabled:opacity-50"
                disabled={isLoading || otp.length !== 6}
                onClick={handleVerifyOtp}
              >
                {isLoading ? (
                  <Loader2 className="animate-spin" size={18} />
                ) : (
                  "확인"
                )}
              </button>
              <button
                className="w-full py-2 text-[var(--text-tertiary)] text-sm transition-colors hover:text-white"
                disabled={isLoading}
                onClick={handleSendOtp}
              >
                인증번호 다시 받기
              </button>
            </div>
          </>
        )}

        {step === "nickname" && (
          <>
            <div className="mb-2 flex items-center justify-between">
              <h3 className="font-semibold text-white">환영합니다!</h3>
              <button
                className="-mr-1 p-1 text-[var(--text-tertiary)] transition-colors hover:text-white"
                onClick={handleClose}
              >
                <X size={20} />
              </button>
            </div>
            <p className="mb-6 text-[var(--text-secondary)] text-sm">
              사용할 닉네임을 입력해주세요
            </p>
            <div className="space-y-4">
              <input
                autoFocus
                className="w-full rounded-xl border border-[var(--card-border)] bg-[var(--background)] px-4 py-3 text-white transition-colors placeholder:text-[var(--text-tertiary)] focus:border-[var(--accent-primary)] focus:outline-none"
                maxLength={20}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="미입력 시 랜덤 생성"
                type="text"
                value={nickname}
              />
              <div className="flex gap-2">
                <button
                  className="flex-1 rounded-xl bg-[var(--card-border)] py-3 font-medium text-[var(--text-secondary)]"
                  onClick={handleClose}
                >
                  건너뛰기
                </button>
                <button
                  className="flex-1 rounded-xl bg-[var(--accent-primary)] py-3 font-medium text-white"
                  onClick={handleClose}
                >
                  시작하기
                </button>
              </div>
            </div>
            <p className="mt-4 text-center text-[var(--text-tertiary)] text-xs">
              10,000 코인이 지급되었습니다 🍪
            </p>
          </>
        )}
      </div>
    </div>
  );
}
