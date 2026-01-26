'use client';

/**
 * Password Reset Confirmation Page (AUTH-10)
 *
 * Users arrive here after clicking the reset link in their email.
 * Supabase handles token validation via URL hash parameters.
 *
 * Features:
 * - Real-time password strength feedback
 * - Breach database check on new password (AUTH-03)
 * - Password requirements display
 */

import { useState, useCallback, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { createBrowserClient } from '@supabase/ssr';

// Password requirements for display
const PASSWORD_REQUIREMENTS = [
  { id: 'length', label: 'At least 12 characters', test: (p: string) => p.length >= 12 },
  { id: 'uppercase', label: 'One uppercase letter', test: (p: string) => /[A-Z]/.test(p) },
  { id: 'lowercase', label: 'One lowercase letter', test: (p: string) => /[a-z]/.test(p) },
  { id: 'number', label: 'One number', test: (p: string) => /[0-9]/.test(p) },
  { id: 'special', label: 'One special character', test: (p: string) => /[^A-Za-z0-9]/.test(p) },
];

function ResetPasswordConfirmForm() {
  // Form state
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // UI state
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');
  const [breachWarning, setBreachWarning] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);
  const [isValidSession, setIsValidSession] = useState<boolean | null>(null);

  // Create browser Supabase client
  const supabase = createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );

  // Check if user has a valid recovery session
  useEffect(() => {
    const checkSession = async () => {
      // Supabase handles the recovery token from URL automatically
      const { data: { session }, error: sessionError } = await supabase.auth.getSession();

      if (sessionError) {
        console.error('Session error:', sessionError);
        setIsValidSession(false);
        return;
      }

      // Check if this is a recovery session
      if (session?.user) {
        setIsValidSession(true);
      } else {
        // No session - might be loading from hash, wait a bit
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event, newSession) => {
          if (event === 'PASSWORD_RECOVERY' || (event === 'SIGNED_IN' && newSession)) {
            setIsValidSession(true);
            subscription.unsubscribe();
          } else if (event === 'SIGNED_OUT') {
            setIsValidSession(false);
            subscription.unsubscribe();
          }
        });

        // Timeout after 3 seconds
        setTimeout(() => {
          if (isValidSession === null) {
            setIsValidSession(false);
          }
        }, 3000);
      }
    };

    checkSession();
  }, [supabase, isValidSession]);

  // Debounced breach check
  useEffect(() => {
    if (password.length < 12) {
      setBreachWarning('');
      return;
    }

    // Only check if password meets basic requirements
    const meetsRequirements = PASSWORD_REQUIREMENTS.every(req => req.test(password));
    if (!meetsRequirements) {
      setBreachWarning('');
      return;
    }

    const timeoutId = setTimeout(async () => {
      try {
        const response = await fetch('/api/trpc/auth.validatePassword', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ json: { password } }),
        });

        const result = await response.json();
        const data = result.result?.data?.json;

        if (data && !data.valid && data.errors?.some((e: string) => e.includes('breach'))) {
          setBreachWarning('This password has appeared in a data breach. Please choose a different one.');
        } else {
          setBreachWarning('');
        }
      } catch (err) {
        console.error('Breach check error:', err);
      }
    }, 500);

    return () => clearTimeout(timeoutId);
  }, [password]);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    // Client-side validation
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }

    const unmetRequirements = PASSWORD_REQUIREMENTS.filter(req => !req.test(password));
    if (unmetRequirements.length > 0) {
      setError('Please meet all password requirements');
      return;
    }

    if (breachWarning) {
      setError('Please choose a password that has not been exposed in a data breach');
      return;
    }

    setIsLoading(true);

    try {
      const response = await fetch('/api/trpc/auth.resetPassword', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: { newPassword: password },
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        const errorMessage = result.error?.json?.message || 'Failed to reset password';
        setError(errorMessage);
        setIsLoading(false);
        return;
      }

      // Sign out after successful reset (user should log in fresh)
      await supabase.auth.signOut();
      setIsSuccess(true);
    } catch (err) {
      console.error('Password reset error:', err);
      setError('An unexpected error occurred. Please try again.');
      setIsLoading(false);
    }
  }, [password, confirmPassword, breachWarning, supabase]);

  // Success state
  if (isSuccess) {
    return (
      <div className="text-center">
        <div className="w-16 h-16 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg
            className="w-8 h-8 text-green-600 dark:text-green-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 13l4 4L19 7"
            />
          </svg>
        </div>

        <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
          Password reset successful
        </h2>
        <p className="text-slate-600 dark:text-slate-400 mb-6">
          Your password has been updated. You can now sign in with your new password.
        </p>

        <Link
          href="/login"
          className="block w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors text-center"
        >
          Sign in
        </Link>
      </div>
    );
  }

  // Loading/validating session state
  if (isValidSession === null) {
    return (
      <div className="text-center py-8">
        <div className="w-8 h-8 border-2 border-blue-600 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-slate-600 dark:text-slate-400">
          Validating reset link...
        </p>
      </div>
    );
  }

  // Invalid or expired link
  if (isValidSession === false) {
    return (
      <div className="text-center">
        <div className="w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg
            className="w-8 h-8 text-red-600 dark:text-red-400"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
            />
          </svg>
        </div>

        <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
          Invalid or expired link
        </h2>
        <p className="text-slate-600 dark:text-slate-400 mb-6">
          This password reset link is invalid or has expired. Reset links are valid for 1 hour.
        </p>

        <div className="space-y-3">
          <Link
            href="/reset-password"
            className="block w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-lg transition-colors text-center"
          >
            Request new reset link
          </Link>

          <Link
            href="/login"
            className="block w-full text-center py-2 px-4 text-blue-600 hover:text-blue-700 font-medium"
          >
            Back to sign in
          </Link>
        </div>
      </div>
    );
  }

  // Password requirements met count
  const metRequirements = PASSWORD_REQUIREMENTS.filter(req => req.test(password)).length;
  const passwordsMatch = password && confirmPassword && password === confirmPassword;

  // Form
  return (
    <div>
      <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
        Set new password
      </h2>
      <p className="text-slate-600 dark:text-slate-400 mb-6">
        Please choose a strong password for your account.
      </p>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
          <p className="text-red-700 dark:text-red-400 text-sm">{error}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* New Password */}
        <div>
          <label
            htmlFor="password"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
          >
            New password
          </label>
          <div className="relative">
            <input
              id="password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              disabled={isLoading}
              className="w-full px-4 py-2 pr-10 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-white"
              autoComplete="new-password"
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

        {/* Password Requirements Checklist */}
        {password && (
          <div className="bg-slate-50 dark:bg-slate-700/50 rounded-lg p-4">
            <div className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
              Password strength: {metRequirements}/{PASSWORD_REQUIREMENTS.length}
            </div>
            <div className="space-y-1">
              {PASSWORD_REQUIREMENTS.map((req) => {
                const met = req.test(password);
                return (
                  <div key={req.id} className="flex items-center gap-2 text-sm">
                    {met ? (
                      <svg className="w-4 h-4 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                      </svg>
                    ) : (
                      <svg className="w-4 h-4 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    )}
                    <span className={met ? 'text-green-700 dark:text-green-400' : 'text-slate-500 dark:text-slate-400'}>
                      {req.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Breach Warning */}
        {breachWarning && (
          <div className="bg-orange-50 dark:bg-orange-900/20 border border-orange-200 dark:border-orange-800 rounded-lg p-4">
            <div className="flex items-start gap-3">
              <svg className="w-5 h-5 text-orange-600 dark:text-orange-400 flex-shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <p className="text-orange-700 dark:text-orange-400 text-sm">{breachWarning}</p>
            </div>
          </div>
        )}

        {/* Confirm Password */}
        <div>
          <label
            htmlFor="confirmPassword"
            className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1"
          >
            Confirm new password
          </label>
          <div className="relative">
            <input
              id="confirmPassword"
              type={showConfirmPassword ? 'text' : 'password'}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              disabled={isLoading}
              className={`w-full px-4 py-2 pr-10 border rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-white ${
                confirmPassword && !passwordsMatch
                  ? 'border-red-300 dark:border-red-600'
                  : 'border-slate-300 dark:border-slate-600'
              }`}
              autoComplete="new-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowConfirmPassword(!showConfirmPassword)}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 dark:text-slate-400"
            >
              {showConfirmPassword ? 'Hide' : 'Show'}
            </button>
          </div>
          {confirmPassword && !passwordsMatch && (
            <p className="text-red-600 dark:text-red-400 text-sm mt-1">
              Passwords do not match
            </p>
          )}
          {passwordsMatch && (
            <p className="text-green-600 dark:text-green-400 text-sm mt-1 flex items-center gap-1">
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Passwords match
            </p>
          )}
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading || !passwordsMatch || metRequirements < PASSWORD_REQUIREMENTS.length || !!breachWarning}
          className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium rounded-lg transition-colors"
        >
          {isLoading ? 'Resetting password...' : 'Reset password'}
        </button>
      </form>

      <p className="text-center text-sm text-slate-600 dark:text-slate-400 mt-6">
        <Link href="/login" className="text-blue-600 hover:underline font-medium">
          Back to sign in
        </Link>
      </p>
    </div>
  );
}

// Loading skeleton
function ResetConfirmSkeleton() {
  return (
    <div className="animate-pulse">
      <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded w-3/4 mb-2" />
      <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-full mb-6" />
      <div className="space-y-4">
        <div className="h-10 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-24 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-10 bg-slate-200 dark:bg-slate-700 rounded" />
        <div className="h-10 bg-slate-200 dark:bg-slate-700 rounded" />
      </div>
    </div>
  );
}

export default function ResetPasswordConfirmPage() {
  return (
    <Suspense fallback={<ResetConfirmSkeleton />}>
      <ResetPasswordConfirmForm />
    </Suspense>
  );
}
