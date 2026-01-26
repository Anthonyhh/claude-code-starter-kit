'use client';

/**
 * Login page with MFA verification.
 *
 * Flow:
 * 1. User enters email/phone + password
 * 2. If MFA enabled, prompt for TOTP code
 * 3. On success, redirect to dashboard
 *
 * AUTH-05: Secure login with MFA
 */

import { useState, useCallback, useRef, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const redirectParam = searchParams.get('redirect');

  // Safe redirect function that validates the target
  const redirectToTarget = useCallback(() => {
    // Only allow internal redirects (prevent open redirect vulnerability)
    if (redirectParam && redirectParam.startsWith('/') && !redirectParam.startsWith('//')) {
      window.location.href = redirectParam;
    } else {
      router.push('/dashboard');
    }
  }, [redirectParam, router]);

  // Form state
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // MFA state
  const [mfaRequired, setMfaRequired] = useState(false);
  const [mfaUserId, setMfaUserId] = useState('');
  const [mfaTenantId, setMfaTenantId] = useState('');
  const [mfaCode, setMfaCode] = useState(['', '', '', '', '', '']);
  const [useBackupCode, setUseBackupCode] = useState(false);
  const [backupCode, setBackupCode] = useState('');
  const mfaInputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // UI state
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  // Handle credential submission
  const handleLogin = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/trpc/auth.login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: { identifier, password },
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        const errorMessage = result.error?.json?.message || 'Login failed';
        setError(errorMessage);
        setIsLoading(false);
        return;
      }

      const data = result.result?.data?.json;

      if (data?.requiresMFA) {
        // MFA required - show code input
        setMfaRequired(true);
        setMfaUserId(data.userId);
        setMfaTenantId(data.tenantId);
        setIsLoading(false);
        // Focus first MFA input
        setTimeout(() => mfaInputRefs.current[0]?.focus(), 100);
        return;
      }

      // Login successful - redirect
      redirectToTarget();
    } catch (err) {
      console.error('Login error:', err);
      setError('An unexpected error occurred. Please try again.');
      setIsLoading(false);
    }
  }, [identifier, password, redirectToTarget]);

  // Handle MFA code input
  const handleMfaCodeChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;

    const newCode = [...mfaCode];
    newCode[index] = value.slice(-1);
    setMfaCode(newCode);

    // Auto-advance to next input
    if (value && index < 5) {
      mfaInputRefs.current[index + 1]?.focus();
    }

    // Auto-submit when complete
    if (newCode.every(digit => digit) && newCode.join('').length === 6) {
      handleMfaSubmit(newCode.join(''));
    }
  };

  const handleMfaKeyDown = (index: number, e: React.KeyboardEvent) => {
    if (e.key === 'Backspace' && !mfaCode[index] && index > 0) {
      mfaInputRefs.current[index - 1]?.focus();
    }
  };

  const handleMfaPaste = (e: React.ClipboardEvent) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      const newCode = pasted.split('');
      setMfaCode(newCode);
      handleMfaSubmit(pasted);
    }
  };

  // Handle MFA verification
  const handleMfaSubmit = useCallback(async (code?: string) => {
    const codeToVerify = code || (useBackupCode ? backupCode : mfaCode.join(''));

    if (useBackupCode && !backupCode.trim()) {
      setError('Please enter your backup code');
      return;
    }

    if (!useBackupCode && codeToVerify.length !== 6) {
      setError('Please enter all 6 digits');
      return;
    }

    setError('');
    setIsLoading(true);

    try {
      const response = await fetch('/api/trpc/auth.verifyLoginMFA', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: {
            userId: mfaUserId,
            tenantId: mfaTenantId,
            code: codeToVerify.replace(/-/g, '').toUpperCase(),
            isBackupCode: useBackupCode,
          },
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        const errorMessage = result.error?.json?.message || 'Verification failed';
        setError(errorMessage);
        setMfaCode(['', '', '', '', '', '']);
        mfaInputRefs.current[0]?.focus();
        setIsLoading(false);
        return;
      }

      // MFA verified - redirect
      redirectToTarget();
    } catch (err) {
      console.error('MFA verification error:', err);
      setError('An unexpected error occurred. Please try again.');
      setIsLoading(false);
    }
  }, [mfaUserId, mfaTenantId, mfaCode, useBackupCode, backupCode, redirectToTarget]);

  // MFA verification form
  if (mfaRequired) {
    return (
      <div>
        <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
          Two-factor authentication
        </h2>
        <p className="text-slate-600 dark:text-slate-400 mb-6">
          {useBackupCode
            ? 'Enter one of your backup codes'
            : 'Enter the 6-digit code from your authenticator app'}
        </p>

        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
            <p className="text-red-700 dark:text-red-400 text-sm">{error}</p>
          </div>
        )}

        {useBackupCode ? (
          // Backup code input
          <div className="mb-6">
            <input
              type="text"
              value={backupCode}
              onChange={(e) => setBackupCode(e.target.value.toUpperCase())}
              placeholder="XXXX-XXXX"
              disabled={isLoading}
              className="w-full text-center text-xl font-mono tracking-wider px-4 py-3 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-white"
            />
          </div>
        ) : (
          // TOTP code input
          <div className="flex justify-center gap-2 mb-6" onPaste={handleMfaPaste}>
            {mfaCode.map((digit, index) => (
              <input
                key={index}
                ref={el => { mfaInputRefs.current[index] = el; }}
                type="text"
                inputMode="numeric"
                maxLength={1}
                value={digit}
                onChange={(e) => handleMfaCodeChange(index, e.target.value)}
                onKeyDown={(e) => handleMfaKeyDown(index, e)}
                disabled={isLoading}
                className="w-12 h-14 text-center text-2xl font-bold border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-white disabled:opacity-50"
              />
            ))}
          </div>
        )}

        {/* Verify Button */}
        <button
          onClick={() => handleMfaSubmit()}
          disabled={isLoading || (!useBackupCode && mfaCode.join('').length !== 6)}
          className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium rounded-lg transition-colors mb-4"
        >
          {isLoading ? 'Verifying...' : 'Verify'}
        </button>

        {/* Toggle backup code */}
        <button
          onClick={() => {
            setUseBackupCode(!useBackupCode);
            setError('');
            setBackupCode('');
            setMfaCode(['', '', '', '', '', '']);
          }}
          className="w-full text-center text-sm text-blue-600 hover:underline"
        >
          {useBackupCode ? 'Use authenticator app instead' : 'Lost access? Use a backup code'}
        </button>

        {/* Back to login */}
        <button
          onClick={() => {
            setMfaRequired(false);
            setError('');
            setPassword('');
          }}
          className="w-full text-center text-sm text-slate-600 dark:text-slate-400 mt-4 hover:underline"
        >
          Back to login
        </button>
      </div>
    );
  }

  // Login form
  return (
    <div>
      <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
        Sign in to your account
      </h2>
      <p className="text-slate-600 dark:text-slate-400 mb-6">
        Enter your credentials to continue
      </p>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
          <p className="text-red-700 dark:text-red-400 text-sm">{error}</p>
        </div>
      )}

      <form onSubmit={handleLogin} className="space-y-4">
        {/* Email/Phone Input */}
        <div>
          <label
            htmlFor="identifier"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
          >
            Email or phone
          </label>
          <input
            id="identifier"
            type="text"
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            disabled={isLoading}
            placeholder="you@example.com or +966..."
            className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-white"
            autoComplete="username"
            required
          />
        </div>

        {/* Password Input */}
        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
              className="w-full px-4 py-2 pr-10 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-white"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:text-slate-400"
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          </div>
        </div>

        {/* Forgot Password Link */}
        <div className="text-right">
          <a
            href="/reset-password"
            className="text-sm text-blue-600 hover:underline"
          >
            Forgot password?
          </a>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading || !identifier || !password}
          className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium rounded-lg transition-colors"
        >
          {isLoading ? 'Signing in...' : 'Sign in'}
        </button>
      </form>

      {/* Register Link */}
      <p className="text-center text-sm text-slate-600 dark:text-slate-400 mt-6">
        Don&apos;t have an account?{' '}
        <a href="/register" className="text-blue-600 hover:underline font-medium">
          Create one
        </a>
      </p>
    </div>
  );
}

// Loading fallback for Suspense
function LoginFormSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded w-3/4 mb-2" />
      <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-1/2 mb-6" />
      <div className="space-y-4">
        <div className="h-10 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-10 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-10 bg-slate-200 dark:bg-slate-700 rounded" />
      </div>
    </div>
  );
}

// Main page export with Suspense boundary (Next.js 15 requirement)
export default function LoginPage() {
  return (
    <Suspense fallback={<LoginFormSkeleton />}>
      <LoginForm />
    </Suspense>
  );
}
