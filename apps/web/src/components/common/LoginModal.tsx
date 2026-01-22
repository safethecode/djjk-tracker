'use client';

import { useState } from 'react';
import { X, ChevronLeft, Loader2 } from 'lucide-react';

type Step = 'phone' | 'otp' | 'nickname';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSendOtp: (phone: string) => Promise<{ success: boolean; error?: string; phone?: string }>;
  onVerifyOtp: (phone: string, otp: string, nickname?: string) => Promise<{
    success: boolean;
    error?: string;
    data?: { isNewUser: boolean };
  }>;
}

export function LoginModal({ isOpen, onClose, onSendOtp, onVerifyOtp }: LoginModalProps) {
  const [step, setStep] = useState<Step>('phone');
  const [phone, setPhone] = useState('');
  const [normalizedPhone, setNormalizedPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [nickname, setNickname] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const formatPhoneInput = (value: string) => {
    const digits = value.replace(/\D/g, '');
    if (digits.length <= 3) return digits;
    if (digits.length <= 7) return `${digits.slice(0, 3)}-${digits.slice(3)}`;
    return `${digits.slice(0, 3)}-${digits.slice(3, 7)}-${digits.slice(7, 11)}`;
  };

  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setPhone(formatPhoneInput(e.target.value));
    setError('');
  };

  const handleSendOtp = async () => {
    if (phone.replace(/\D/g, '').length < 10) {
      setError('올바른 전화번호를 입력해주세요');
      return;
    }
    setIsLoading(true);
    setError('');
    const result = await onSendOtp(phone);
    setIsLoading(false);
    if (result.success) {
      setNormalizedPhone(result.phone || phone);
      setStep('otp');
    } else {
      setError(result.error || '인증번호 발송 실패');
    }
  };

  const handleVerifyOtp = async () => {
    if (otp.length !== 6) {
      setError('6자리 인증번호를 입력해주세요');
      return;
    }
    setIsLoading(true);
    setError('');
    const result = await onVerifyOtp(normalizedPhone, otp, nickname || undefined);
    setIsLoading(false);
    if (result.success) {
      if (result.data?.isNewUser) {
        setStep('nickname');
      } else {
        handleClose();
      }
    } else {
      setError(result.error || '인증 실패');
    }
  };

  const handleClose = () => {
    setStep('phone');
    setPhone('');
    setOtp('');
    setNickname('');
    setError('');
    onClose();
  };

  const handleBack = () => {
    setError('');
    if (step === 'otp') {
      setStep('phone');
      setOtp('');
    } else if (step === 'nickname') {
      handleClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center">
      <div className="absolute inset-0 bg-black/70" onClick={handleClose} />
      <div className="relative w-[90%] max-w-[360px] bg-[var(--card-bg)] rounded-2xl p-6 border border-[var(--card-border)]">
        {step === 'phone' && (
          <>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-white">로그인</h3>
              <button
                onClick={handleClose}
                className="p-1 -mr-1 text-[var(--text-tertiary)] hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mb-6">
              전화번호로 간편하게 시작하세요
            </p>
            <div className="space-y-4">
              <input
                type="tel"
                value={phone}
                onChange={handlePhoneChange}
                placeholder="010-0000-0000"
                className="w-full px-4 py-3 bg-[var(--background)] border border-[var(--card-border)] rounded-xl text-white placeholder:text-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-primary)] transition-colors"
                maxLength={13}
                autoFocus
              />
              {error && <p className="text-sm text-[var(--stock-up)]">{error}</p>}
              <button
                onClick={handleSendOtp}
                disabled={isLoading || phone.replace(/\D/g, '').length < 10}
                className="w-full py-3 rounded-xl font-medium bg-[var(--accent-primary)] text-white disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  '인증번호 받기'
                )}
              </button>
            </div>
            <p className="mt-4 text-xs text-center text-[var(--text-tertiary)]">
              신규 가입 시 10,000 코인 지급 🍪
            </p>
          </>
        )}

        {step === 'otp' && (
          <>
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <button
                  onClick={handleBack}
                  className="p-1 -ml-1 text-[var(--text-tertiary)] hover:text-white transition-colors"
                >
                  <ChevronLeft size={20} />
                </button>
                <h3 className="font-semibold text-white">인증번호 입력</h3>
              </div>
              <button
                onClick={handleClose}
                className="p-1 -mr-1 text-[var(--text-tertiary)] hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mb-6">
              {phone}로 전송된 6자리 번호
            </p>
            <div className="space-y-4">
              <input
                type="text"
                inputMode="numeric"
                value={otp}
                onChange={(e) => {
                  setOtp(e.target.value.replace(/\D/g, '').slice(0, 6));
                  setError('');
                }}
                placeholder="000000"
                className="w-full px-4 py-4 bg-[var(--background)] border border-[var(--card-border)] rounded-xl text-white text-center text-xl tracking-[0.3em] placeholder:text-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-primary)] transition-colors"
                maxLength={6}
                autoFocus
              />
              {error && <p className="text-sm text-[var(--stock-up)]">{error}</p>}
              <button
                onClick={handleVerifyOtp}
                disabled={isLoading || otp.length !== 6}
                className="w-full py-3 rounded-xl font-medium bg-[var(--accent-primary)] text-white disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                {isLoading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  '확인'
                )}
              </button>
              <button
                onClick={handleSendOtp}
                disabled={isLoading}
                className="w-full py-2 text-sm text-[var(--text-tertiary)] hover:text-white transition-colors"
              >
                인증번호 다시 받기
              </button>
            </div>
          </>
        )}

        {step === 'nickname' && (
          <>
            <div className="flex items-center justify-between mb-2">
              <h3 className="font-semibold text-white">환영합니다!</h3>
              <button
                onClick={handleClose}
                className="p-1 -mr-1 text-[var(--text-tertiary)] hover:text-white transition-colors"
              >
                <X size={20} />
              </button>
            </div>
            <p className="text-sm text-[var(--text-secondary)] mb-6">
              사용할 닉네임을 입력해주세요
            </p>
            <div className="space-y-4">
              <input
                type="text"
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                placeholder="미입력 시 랜덤 생성"
                className="w-full px-4 py-3 bg-[var(--background)] border border-[var(--card-border)] rounded-xl text-white placeholder:text-[var(--text-tertiary)] focus:outline-none focus:border-[var(--accent-primary)] transition-colors"
                maxLength={20}
                autoFocus
              />
              <div className="flex gap-2">
                <button
                  onClick={handleClose}
                  className="flex-1 py-3 rounded-xl font-medium bg-[var(--card-border)] text-[var(--text-secondary)]"
                >
                  건너뛰기
                </button>
                <button
                  onClick={handleClose}
                  className="flex-1 py-3 rounded-xl font-medium bg-[var(--accent-primary)] text-white"
                >
                  시작하기
                </button>
              </div>
            </div>
            <p className="mt-4 text-xs text-center text-[var(--text-tertiary)]">
              10,000 코인이 지급되었습니다 🍪
            </p>
          </>
        )}
      </div>
    </div>
  );
}
