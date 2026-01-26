'use client';

/**
 * MFA setup page.
 *
 * Flow:
 * 1. Show QR code for authenticator app
 * 2. User scans and enters 6-digit TOTP code
 * 3. Code verified, backup codes generated
 * 4. User acknowledges backup codes
 * 5. Redirect to dashboard
 */

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { formatBackupCode } from '@/lib/auth/mfa';

export default function SetupMFAPage() {
  const router = useRouter();
  const [step, setStep] = useState<'scan' | 'verify' | 'backup'>('scan');
  const [qrCode, setQrCode] = useState('');
  const [secret, setSecret] = useState('');
  const [userId, setUserId] = useState('');
  const [totpCode, setTotpCode] = useState(['', '', '', '', '', '']);
  const [backupCodes, setBackupCodes] = useState<string[]>([]);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showSecret, setShowSecret] = useState(false);
  const [backupAcknowledged, setBackupAcknowledged] = useState(false);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Load pending MFA data and initialize setup
  useEffect(() => {
    const stored = sessionStorage.getItem('pendingMFA');
    if (stored) {
      const data = JSON.parse(stored);
      setUserId(data.userId);
      initializeMFA(data.userId);
    } else {
      // No pending MFA, redirect to register
      router.push('/register');
    }
  }, [router]);

  // Initialize MFA setup (get QR code)
  const initializeMFA = async (uid: string) => {
    try {
      const response = await fetch('/api/trpc/auth.setupMFA', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: { userId: uid },
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError('Failed to initialize MFA setup. Please try again.');
        return;
      }

      const data = result.result?.data?.json;
      if (data) {
        setQrCode(data.qrCode);
        setSecret(data.secret);
      }
    } catch (error) {
      console.error('MFA setup error:', error);
      setError('An unexpected error occurred. Please try again.');
    }
  };

  // Handle TOTP code input
  const handleCodeChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;

    const newCode = [...totpCode];
    newCode[index] = value.slice(-1);
    setTotpCode(newCode);

    if (value && index < 5) {
      inputRefs.current[index + 1]?.focus();
    }

    if (newCode.every(digit => digit) && newCode.join('').length === 6) {
      handleVerify(newCode.join(''));
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !totpCode[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      const newCode = pasted.split('');
      setTotpCode(newCode);
      handleVerify(pasted);
    }
  };

  // Verify TOTP and complete MFA setup
  const handleVerify = async (code?: string) => {
    const totpValue = code || totpCode.join('');
    if (totpValue.length !== 6) {
      setError('Please enter all 6 digits');
      return;
    }

    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/trpc/auth.confirmMFA', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: {
            userId,
            token: totpValue,
          },
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        const errorMessage = result.error?.json?.message || 'Invalid code';
        setError(errorMessage);
        setTotpCode(['', '', '', '', '', '']);
        inputRefs.current[0]?.focus();
        setIsLoading(false);
        return;
      }

      const data = result.result?.data?.json;
      if (data?.backupCodes) {
        setBackupCodes(data.backupCodes);
        setStep('backup');
      }

      setIsLoading(false);
    } catch (error) {
      console.error('MFA verification error:', error);
      setError('An unexpected error occurred. Please try again.');
      setIsLoading(false);
    }
  };

  // Copy backup codes to clipboard
  const handleCopyBackupCodes = async () => {
    const formattedCodes = backupCodes.map(formatBackupCode).join('\n');
    await navigator.clipboard.writeText(formattedCodes);
  };

  // Complete setup and redirect to dashboard
  const handleComplete = () => {
    if (!backupAcknowledged) {
      setError('Please confirm you have saved your backup codes');
      return;
    }

    // Clear pending data
    sessionStorage.removeItem('pendingMFA');

    // Redirect to dashboard
    router.push('/dashboard');
  };

  return (
    <div>
      {step === 'scan' && (
        <>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
            Set up two-factor authentication
          </h2>
          <p className="text-slate-600 dark:text-slate-400 mb-6">
            Scan this QR code with your authenticator app (Google Authenticator, Authy, etc.)
          </p>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
              <p className="text-red-700 dark:text-red-400 text-sm">{error}</p>
            </div>
          )}

          {/* QR Code */}
          <div className="flex justify-center mb-6">
            {qrCode ? (
              <img src={qrCode} alt="MFA QR Code" className="w-48 h-48" />
            ) : (
              <div className="w-48 h-48 bg-slate-100 dark:bg-slate-700 rounded-lg animate-pulse" />
            )}
          </div>

          {/* Manual Entry */}
          <div className="mb-6">
            <button
              onClick={() => setShowSecret(!showSecret)}
              className="text-blue-600 hover:underline text-sm"
            >
              {showSecret ? 'Hide' : 'Show'} manual entry code
            </button>
            {showSecret && secret && (
              <div className="mt-2 p-3 bg-slate-100 dark:bg-slate-700 rounded-lg">
                <p className="text-xs text-slate-500 dark:text-slate-400 mb-1">Secret key:</p>
                <code className="text-sm font-mono break-all">{secret}</code>
              </div>
            )}
          </div>

          {/* Continue Button */}
          <button
            onClick={() => setStep('verify')}
            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors"
          >
            I&apos;ve scanned the QR code
          </button>
        </>
      )}

      {step === 'verify' && (
        <>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
            Verify your setup
          </h2>
          <p className="text-slate-600 dark:text-slate-400 mb-6">
            Enter the 6-digit code from your authenticator app
          </p>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
              <p className="text-red-700 dark:text-red-400 text-sm">{error}</p>
            </div>
          )}

          {/* TOTP Input */}
          <div className="flex justify-center gap-2 mb-6" onPaste={handlePaste}>
            {totpCode.map((digit, index) => (
              <input
                key={index}
                ref={el => { inputRefs.current[index] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleCodeChange(index, e.target.value)}
                onKeyDown={(e) => handleKeyDown(index, e)}
                disabled={isLoading}
                className="w-12 h-14 text-center text-2xl font-bold border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-white disabled:opacity-50"
              />
            ))}
          </div>

          {/* Verify Button */}
          <button
            onClick={() => handleVerify()}
            disabled={isLoading || totpCode.join('').length !== 6}
            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium rounded-lg transition-colors"
          >
            {isLoading ? 'Verifying...' : 'Verify Code'}
          </button>

          {/* Back Link */}
          <button
            onClick={() => setStep('scan')}
            className="w-full text-center text-sm text-slate-600 dark:text-slate-400 mt-4 hover:underline"
          >
            Back to QR code
          </button>
        </>
      )}

      {step === 'backup' && (
        <>
          <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
            Save your backup codes
          </h2>
          <p className="text-slate-600 dark:text-slate-400 mb-4">
            These codes can be used to access your account if you lose your authenticator.
            <span className="font-semibold text-red-600"> This is the only time they will be shown.</span>
          </p>

          {error && (
            <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-4">
              <p className="text-red-700 dark:text-red-400 text-sm">{error}</p>
            </div>
          )}

          {/* Backup Codes Grid */}
          <div className="bg-slate-100 dark:bg-slate-700 rounded-lg p-4 mb-4">
            <div className="grid grid-cols-2 gap-2">
              {backupCodes.map((code, index) => (
                <div
                  key={index}
                  className="font-mono text-sm text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-800 rounded px-3 py-2 text-center"
                >
                  {formatBackupCode(code)}
                </div>
              ))}
            </div>
          </div>

          {/* Copy Button */}
          <button
            onClick={handleCopyBackupCodes}
            className="w-full py-2 px-4 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors mb-4"
          >
            Copy codes to clipboard
          </button>

          {/* Acknowledgment Checkbox */}
          <div className="flex items-start mb-6">
            <input
              type="checkbox"
              id="backupAck"
              checked={backupAcknowledged}
              onChange={(e) => setBackupAcknowledged(e.target.checked)}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="backupAck" className="ml-2 text-sm text-slate-600 dark:text-slate-400">
              I have saved these backup codes in a secure location
            </label>
          </div>

          {/* Complete Button */}
          <button
            onClick={handleComplete}
            disabled={!backupAcknowledged}
            className="w-full py-3 px-4 bg-green-600 hover:bg-green-700 disabled:bg-green-400 text-white font-medium rounded-lg transition-colors"
          >
            Complete Setup
          </button>
        </>
      )}
    </div>
  );
}
