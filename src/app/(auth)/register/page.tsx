'use client';

/**
 * User registration page.
 *
 * Flow:
 * 1. User enters email/phone + password
 * 2. Accepts terms and privacy policy
 * 3. Password validated (complexity + breach check)
 * 4. Account created, OTP sent
 * 5. Redirects to /verify-otp
 */

import { useState, useCallback, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { calculatePasswordStrength } from '@/lib/auth/password';

function RegisterForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const tenantSlug = searchParams.get('club') || '';

  const [formData, setFormData] = useState({
    email: '',
    phone: '',
    password: '',
    tenantSlug: tenantSlug,
    consentTerms: false,
    consentPrivacy: false,
    consentMarketing: false,
  });

  const [identifierType, setIdentifierType] = useState<'email' | 'phone'>('email');
  const [passwordStrength, setPasswordStrength] = useState<{ score: number; label: 'weak' | 'fair' | 'good' | 'strong' }>({ score: 0, label: 'weak' });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [isLoading, setIsLoading] = useState(false);

  // Update password strength indicator on password change
  const handlePasswordChange = useCallback((password: string) => {
    setFormData(prev => ({ ...prev, password }));
    setPasswordStrength(calculatePasswordStrength(password));
  }, []);

  // Handle form submission
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrors({});
    setIsLoading(true);

    try {
      // Client-side validation
      const newErrors: Record<string, string> = {};

      if (!formData.tenantSlug) {
        newErrors.tenantSlug = 'Please enter your investment club code';
      }

      if (identifierType === 'email' && !formData.email) {
        newErrors.email = 'Email is required';
      } else if (identifierType === 'phone' && !formData.phone) {
        newErrors.phone = 'Phone number is required';
      }

      if (formData.password.length < 12) {
        newErrors.password = 'Password must be at least 12 characters';
      }

      if (!formData.consentTerms) {
        newErrors.consentTerms = 'You must accept the terms and conditions';
      }

      if (!formData.consentPrivacy) {
        newErrors.consentPrivacy = 'You must accept the privacy policy';
      }

      if (Object.keys(newErrors).length > 0) {
        setErrors(newErrors);
        setIsLoading(false);
        return;
      }

      // Call tRPC register endpoint
      const response = await fetch('/api/trpc/auth.register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: {
            email: identifierType === 'email' ? formData.email : undefined,
            phone: identifierType === 'phone' ? formData.phone : undefined,
            password: formData.password,
            tenantSlug: formData.tenantSlug,
            consentTerms: formData.consentTerms,
            consentPrivacy: formData.consentPrivacy,
            consentMarketing: formData.consentMarketing,
          },
        }),
      });

      const result = await response.json();

      if (!response.ok) {
        const errorMessage = result.error?.json?.message || result.error?.message || 'Registration failed';
        setErrors({ form: errorMessage });
        setIsLoading(false);
        return;
      }

      // Store user data for OTP verification
      const data = result.result?.data?.json;
      if (data) {
        sessionStorage.setItem('pendingVerification', JSON.stringify({
          userId: data.userId,
          identifier: data.identifier,
          identifierType: data.identifierType,
        }));
      }

      // Redirect to OTP verification
      router.push('/verify-otp');
    } catch (error) {
      console.error('Registration error:', error);
      setErrors({ form: 'An unexpected error occurred. Please try again.' });
      setIsLoading(false);
    }
  };

  const getStrengthColor = () => {
    switch (passwordStrength.label) {
      case 'weak': return 'bg-red-500';
      case 'fair': return 'bg-yellow-500';
      case 'good': return 'bg-blue-500';
      case 'strong': return 'bg-green-500';
    }
  };

  return (
    <div>
      <h2 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
        Create your account
      </h2>
      <p className="text-slate-600 dark:text-slate-400 mb-6">
        Join your investment club today
      </p>

      {errors.form && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
          <p className="text-red-700 dark:text-red-400 text-sm">{errors.form}</p>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Club Code */}
        <div>
          <label htmlFor="tenantSlug" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Investment Club Code
          </label>
          <input
            type="text"
            id="tenantSlug"
            value={formData.tenantSlug}
            onChange={(e) => setFormData(prev => ({ ...prev, tenantSlug: e.target.value }))}
            className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-white"
            placeholder="Enter your club code"
          />
          {errors.tenantSlug && (
            <p className="text-red-500 text-sm mt-1">{errors.tenantSlug}</p>
          )}
        </div>

        {/* Identifier Type Toggle */}
        <div className="flex rounded-lg border border-slate-300 dark:border-slate-600 overflow-hidden">
          <button
            type="button"
            onClick={() => setIdentifierType('email')}
            className={`flex-1 py-2 text-sm font-medium ${
              identifierType === 'email'
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            Email
          </button>
          <button
            type="button"
            onClick={() => setIdentifierType('phone')}
            className={`flex-1 py-2 text-sm font-medium ${
              identifierType === 'phone'
                ? 'bg-blue-500 text-white'
                : 'bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-300'
            }`}
          >
            Phone
          </button>
        </div>

        {/* Email or Phone Input */}
        {identifierType === 'email' ? (
          <div>
            <label htmlFor="email" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Email Address
            </label>
            <input
              type="email"
              id="email"
              value={formData.email}
              onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
              className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-white"
              placeholder="you@example.com"
            />
            {errors.email && (
              <p className="text-red-500 text-sm mt-1">{errors.email}</p>
            )}
          </div>
        ) : (
          <div>
            <label htmlFor="phone" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
              Phone Number
            </label>
            <input
              type="tel"
              id="phone"
              value={formData.phone}
              onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
              className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-white"
              placeholder="+966501234567"
            />
            {errors.phone && (
              <p className="text-red-500 text-sm mt-1">{errors.phone}</p>
            )}
            <p className="text-slate-500 text-xs mt-1">Include country code (e.g., +966 for Saudi Arabia)</p>
          </div>
        )}

        {/* Password Input with Strength Indicator */}
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-1">
            Password
          </label>
          <input
            type="password"
            id="password"
            value={formData.password}
            onChange={(e) => handlePasswordChange(e.target.value)}
            className="w-full px-4 py-2 border border-slate-300 dark:border-slate-600 rounded-lg focus:ring-2 focus:ring-blue-500 dark:bg-slate-700 dark:text-white"
            placeholder="Min. 12 characters"
          />
          {formData.password && (
            <div className="mt-2">
              <div className="h-1 bg-slate-200 dark:bg-slate-600 rounded-full overflow-hidden">
                <div
                  className={`h-full ${getStrengthColor()} transition-all duration-300`}
                  style={{ width: `${passwordStrength.score}%` }}
                />
              </div>
              <p className={`text-xs mt-1 ${
                passwordStrength.label === 'weak' ? 'text-red-500' :
                passwordStrength.label === 'fair' ? 'text-yellow-600' :
                passwordStrength.label === 'good' ? 'text-blue-500' :
                'text-green-500'
              }`}>
                Password strength: {passwordStrength.label}
              </p>
            </div>
          )}
          {errors.password && (
            <p className="text-red-500 text-sm mt-1">{errors.password}</p>
          )}
          <p className="text-slate-500 text-xs mt-1">
            Use 12+ characters with uppercase, lowercase, numbers, and symbols
          </p>
        </div>

        {/* Consent Checkboxes */}
        <div className="space-y-3 pt-2">
          <div className="flex items-start">
            <input
              type="checkbox"
              id="consentTerms"
              checked={formData.consentTerms}
              onChange={(e) => setFormData(prev => ({ ...prev, consentTerms: e.target.checked }))}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="consentTerms" className="ml-2 text-sm text-slate-600 dark:text-slate-400">
              I agree to the <a href="/terms" className="text-blue-600 hover:underline">Terms and Conditions</a> *
            </label>
          </div>
          {errors.consentTerms && (
            <p className="text-red-500 text-sm">{errors.consentTerms}</p>
          )}

          <div className="flex items-start">
            <input
              type="checkbox"
              id="consentPrivacy"
              checked={formData.consentPrivacy}
              onChange={(e) => setFormData(prev => ({ ...prev, consentPrivacy: e.target.checked }))}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="consentPrivacy" className="ml-2 text-sm text-slate-600 dark:text-slate-400">
              I agree to the <a href="/privacy" className="text-blue-600 hover:underline">Privacy Policy</a> *
            </label>
          </div>
          {errors.consentPrivacy && (
            <p className="text-red-500 text-sm">{errors.consentPrivacy}</p>
          )}

          <div className="flex items-start">
            <input
              type="checkbox"
              id="consentMarketing"
              checked={formData.consentMarketing}
              onChange={(e) => setFormData(prev => ({ ...prev, consentMarketing: e.target.checked }))}
              className="mt-1 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
            <label htmlFor="consentMarketing" className="ml-2 text-sm text-slate-600 dark:text-slate-400">
              I would like to receive updates and marketing communications (optional)
            </label>
          </div>
        </div>

        {/* Submit Button */}
        <button
          type="submit"
          disabled={isLoading}
          className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-medium rounded-lg transition-colors mt-6"
        >
          {isLoading ? 'Creating account...' : 'Create Account'}
        </button>
      </form>

      {/* Login Link */}
      <p className="text-center text-sm text-slate-600 dark:text-slate-400 mt-6">
        Already have an account?{' '}
        <a href="/login" className="text-blue-600 hover:underline font-medium">
          Sign in
        </a>
      </p>
    </div>
  );
}

// Loading fallback for Suspense
function RegisterFormSkeleton() {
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
export default function RegisterPage() {
  return (
    <Suspense fallback={<RegisterFormSkeleton />}>
      <RegisterForm />
    </Suspense>
  );
}
