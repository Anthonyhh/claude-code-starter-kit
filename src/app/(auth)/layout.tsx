'use client';

/**
 * Auth layout for registration and verification flow.
 * Provides centered card layout with branding.
 */

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-50 to-slate-100 dark:from-slate-900 dark:to-slate-800 p-4">
      <div className="w-full max-w-md">
        {/* Logo/Brand */}
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
            DICPOS
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-2">
            Digital Investment Club Platform
          </p>
        </div>

        {/* Card container */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg p-6 sm:p-8">
          {children}
        </div>

        {/* Footer */}
        <p className="text-center text-sm text-slate-500 dark:text-slate-400 mt-6">
          &copy; {new Date().getFullYear()} DICPOS. All rights reserved.
        </p>
      </div>
    </div>
  );
}
