'use client';

/**
 * Dashboard home page.
 * Shows user overview and quick actions.
 */

export default function DashboardPage() {
  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-6">
        Dashboard
      </h1>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Placeholder cards */}
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-medium text-slate-900 dark:text-white mb-2">
            Welcome
          </h2>
          <p className="text-slate-600 dark:text-slate-400">
            Your account is set up and ready. Complete your KYC verification to start investing.
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-medium text-slate-900 dark:text-white mb-2">
            KYC Status
          </h2>
          <p className="text-amber-600 dark:text-amber-400 font-medium">
            Pending
          </p>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Submit your documents to get verified
          </p>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-lg shadow p-6">
          <h2 className="text-lg font-medium text-slate-900 dark:text-white mb-2">
            Security
          </h2>
          <p className="text-green-600 dark:text-green-400 font-medium">
            MFA Enabled
          </p>
          <a
            href="/dashboard/settings/sessions"
            className="text-sm text-blue-600 hover:underline mt-1 inline-block"
          >
            Manage sessions
          </a>
        </div>
      </div>
    </div>
  );
}
