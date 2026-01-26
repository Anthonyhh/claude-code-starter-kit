'use client';

/**
 * OTP verification page.
 *
 * Flow:
 * 1. User enters 6-digit code received via email/SMS
 * 2. Code verified with Supabase
 * 3. On success, redirects to /setup-mfa
 */

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';

export default function VerifyOTPPage() {
  const router = useRouter();
  const [otp, setOtp] = useState(['', '', '', '', '', '']);
  const [pendingData, setPendingData] = useState<{
    userId: string;
    identifier: string;
    identifierType: 'email' | 'sms';
  } | null>(null);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [resendCooldown, setResendCooldown] = useState(0);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Load pending verification data from session storage
  useEffect(() => {
    const stored = sessionStorage.getItem('pendingVerification');
    if (stored) {
      setPendingData(JSON.parse(stored));
    } else {
      // No pending verification, redirect to register
      router.push('/register');
    }
  }, [router]);

  // Handle OTP input
  const handleOtpChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return; // Only allow digits

    const newOtp = [...otp];
    newOtp[index] = value.slice(-1); // Take only last character
    setOtp(newOtp);

    // Auto-advance to next input
    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when all digits entered
    if (newOtp.every(digit => digit) && newOtp.join('').length === 6) {
      handleSubmit(newOtp.join(''));
    }
  };

  // Handle backspace
  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !otp[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  // Handle paste
  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      const newOtp = pasted.split('');
      setOtp(newOtp);
      handleSubmit(pasted);
    }
  };

  // Submit OTP for verification
  const handleSubmit = async (code?: string) => {
    if (!pendingData) return;

    const otpCode = code || otp.join('');
    if (otpCode.length !== 6) {
      setError('Please enter all 6 digits');
      return;
    }

    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/trpc/auth.verifyOTP', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: {
            identifier: pendingData.identifier,
            token: otpCode,
            type: pendingData.identifierType,
          },
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        const errorMessage = result.error?.json?.message || 'Invalid verification code';
        setError(errorMessage);
        setOtp(['', '', '', '', '', '']);
        inputRefs.current[0]?.focus();
        setIsLoading(false);
        return;
      }

      // Update session storage with userId for MFA setup
      sessionStorage.setItem('pendingMFA', JSON.stringify({
        userId: pendingData.userId,
      }));

      // Clear verification data
      sessionStorage.removeItem('pendingVerification');

      // Redirect to MFA setup
      const data = result.result?.data?.json;
      router.push(data?.redirectTo || '/setup-mfa');
    } catch (error) {
      console.error('OTP verification error:', error);
      setError('An unexpected error occurred. Please try again.');
      setIsLoading(false);
    }
  };

  // Resend OTP
  const handleResend = async () => {
    if (!pendingData || resendCooldown > 0) return;

    try {
      const response = await fetch('/api/trpc/auth.resendOTP', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: {
            identifier: pendingData.identifier,
            type: pendingData.identifierType,
          },
        }),
      });

      if (response.ok) {
        setResendCooldown(60);
        const interval = setInterval(() => {
          setResendCooldown(prev => {
            if (prev <= 1) {
              clearInterval(interval);
              return 0;
            }
            return prev - 1;
          });
        }, 1000);
      }
    } catch (error) {
      console.error('Resend OTP error:', error);
    }
  };

  const maskedIdentifier = pendingData?.identifier
    ? pendingData.identifierType === 'email'
      ? `${pendingData.identifier.slice(0, 3)}***@${pendingData.identifier.split('@')[1]}`
      : `${pendingData.identifier.slice(0, 6)}***`
    : '';

  return (
    <div>
      <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
        Verify your {pendingData?.identifierType === 'email' ? 'email' : 'phone'}
      </h2>
      <p className="text-slate-600 dark:text-slate-400 mb-6">
        We sent a 6-digit code to <span className="font-medium">{maskedIdentifier}</span>
      </p>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
          <p className="text-red-700 dark:text-red-400 text-sm">{error}</p>
        </div>
      )}

      {/* OTP Input */}
      <div className="flex justify-center gap-2 mb-6" onPaste={handlePaste}>
        {otp.map((digit, index) => (
          <input
            key={index}
            ref={el => { inputRefs.current[index] = el; }}
            type="text"
            inputMode="numeric"
            maxLength={1}
            value={digit}
            onChange={(e) => handleOtpChange(index, e.target.value)}
            onKeyDown={(e) => handleKeyDown(index, e)}
            disabled={isLoading}
            className="w-12 h-14 text-center text-2xl font-bold border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-white disabled:opacity-50"
          />
        ))}
      </div>

      {/* Verify Button */}
      <button
        onClick={() => handleSubmit()}
        disabled={isLoading || otp.join('').length !== 6}
        className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium rounded-lg transition-colors"
      >
        {isLoading ? 'Verifying...' : 'Verify Code'}
      </button>

      {/* Resend Link */}
      <div className="text-center mt-6">
        {resendCooldown > 0 ? (
          <p className="text-slate-500 text-sm">
            Resend code in {resendCooldown}s
          </p>
        ) : (
          <button
            onClick={handleResend}
            className="text-blue-600 hover:underline text-sm font-medium"
          >
            Didn&apos;t receive a code? Resend
          </button>
        )}
      </div>

      {/* Back Link */}
      <p className="text-center text-sm text-slate-600 dark:text-slate-400 mt-4">
        <a href="/register" className="text-blue-600 hover:underline">
          Use a different email/phone
        </a>
      </p>
    </div>
  );
}
