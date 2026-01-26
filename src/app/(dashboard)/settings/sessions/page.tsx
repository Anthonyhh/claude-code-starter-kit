'use client';

/**
 * Active sessions management page.
 *
 * Shows all active sessions with:
 * - Device type and browser info
 * - IP address and location
 * - Last active timestamp
 * - Option to revoke individual sessions
 * - "Sign out all other devices" action
 *
 * AUTH-07: View active sessions with device/location info
 * AUTH-08: Revoke any active session
 */

import { useState, useEffect, useCallback } from 'react';

interface Session {
  id: string;
  deviceType: string;
  browserName: string;
  browserVersion: string;
  osName: string;
  osVersion: string;
  ipAddress: string | null;
  locationCity: string | null;
  locationCountry: string | null;
  lastActiveAt: string;
  createdAt: string;
  isCurrent: boolean;
}

// Device type icons (using emoji for simplicity, could use heroicons)
function getDeviceIcon(deviceType: string): string {
  switch (deviceType.toLowerCase()) {
    case 'mobile':
      return '\u{1F4F1}'; // Mobile phone emoji
    case 'tablet':
      return '\u{1F4F1}'; // Tablet (using mobile)
    default:
      return '\u{1F4BB}'; // Laptop emoji
  }
}

export default function SessionsPage() {
  const [sessions, setSessions] = useState<Session[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [revokingId, setRevokingId] = useState<string | null>(null);
  const [isRevokingAll, setIsRevokingAll] = useState(false);

  // Fetch sessions
  const fetchSessions = useCallback(async () => {
    try {
      const response = await fetch('/api/trpc/session.list', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error?.json?.message || 'Failed to load sessions');
        return;
      }

      setSessions(result.result?.data?.json || []);
    } catch (err) {
      console.error('Fetch sessions error:', err);
      setError('Failed to load sessions. Please try again.');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // Revoke single session
  const handleRevoke = async (sessionId: string) => {
    setRevokingId(sessionId);
    setError('');

    try {
      const response = await fetch('/api/trpc/session.revoke', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          json: { sessionId },
        }),
      });

      if (!response.ok) {
        const result = await response.json();
        setError(result.error?.json?.message || 'Failed to revoke session');
        return;
      }

      // Remove from local state
      setSessions(prev => prev.filter(s => s.id !== sessionId));
    } catch (err) {
      console.error('Revoke session error:', err);
      setError('Failed to revoke session. Please try again.');
    } finally {
      setRevokingId(null);
    }
  };

  // Revoke all other sessions
  const handleRevokeAll = async () => {
    if (!confirm('Sign out of all other devices? You will remain signed in on this device.')) {
      return;
    }

    setIsRevokingAll(true);
    setError('');

    try {
      const response = await fetch('/api/trpc/session.revokeAll', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ json: {} }),
      });

      const result = await response.json();

      if (!response.ok) {
        setError(result.error?.json?.message || 'Failed to revoke sessions');
        return;
      }

      // Refresh session list
      await fetchSessions();
    } catch (err) {
      console.error('Revoke all error:', err);
      setError('Failed to revoke sessions. Please try again.');
    } finally {
      setIsRevokingAll(false);
    }
  };

  // Format relative time
  const formatRelativeTime = (dateString: string): string => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMins / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMins < 1) return 'Just now';
    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    if (diffDays < 7) return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
    return date.toLocaleDateString();
  };

  if (isLoading) {
    return (
      <div className="animate-pulse">
        <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded w-1/4 mb-6" />
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-24 bg-slate-200 dark:bg-slate-700 rounded" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex justify-between items-center mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Active Sessions
          </h1>
          <p className="text-slate-600 dark:text-slate-400 mt-1">
            Manage devices where you are currently signed in
          </p>
        </div>

        {sessions.length > 1 && (
          <button
            onClick={handleRevokeAll}
            disabled={isRevokingAll}
            className="px-4 py-2 text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 font-medium disabled:opacity-50"
          >
            {isRevokingAll ? 'Signing out...' : 'Sign out all other devices'}
          </button>
        )}
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
          <p className="text-red-700 dark:text-red-400 text-sm">{error}</p>
        </div>
      )}

      {sessions.length === 0 ? (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow p-8 text-center">
          <p className="text-slate-600 dark:text-slate-400">
            No active sessions found.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {sessions.map(session => (
            <div
              key={session.id}
              className={`bg-white dark:bg-slate-800 rounded-lg shadow p-4 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 ${
                session.isCurrent ? 'ring-2 ring-green-500' : ''
              }`}
            >
              <div className="flex items-start gap-4">
                {/* Device icon */}
                <div className="text-3xl">
                  {getDeviceIcon(session.deviceType)}
                </div>

                {/* Session details */}
                <div>
                  <div className="font-medium text-slate-900 dark:text-white flex items-center gap-2">
                    {session.browserName} on {session.osName}
                    {session.isCurrent && (
                      <span className="text-xs bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 px-2 py-0.5 rounded-full">
                        This device
                      </span>
                    )}
                  </div>

                  <div className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {session.locationCity && session.locationCountry
                      ? `${session.locationCity}, ${session.locationCountry}`
                      : 'Unknown location'}
                    {session.ipAddress && (
                      <span className="ml-2 text-slate-400 dark:text-slate-500">
                        ({session.ipAddress})
                      </span>
                    )}
                  </div>

                  <div className="text-xs text-slate-400 dark:text-slate-500 mt-1">
                    Last active: {formatRelativeTime(session.lastActiveAt)}
                  </div>
                </div>
              </div>

              {/* Revoke button */}
              {!session.isCurrent && (
                <button
                  onClick={() => handleRevoke(session.id)}
                  disabled={revokingId === session.id}
                  className="text-red-600 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300 font-medium disabled:opacity-50 whitespace-nowrap"
                >
                  {revokingId === session.id ? 'Revoking...' : 'Revoke'}
                </button>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Security info */}
      <div className="mt-8 p-4 bg-slate-100 dark:bg-slate-800 rounded-lg">
        <h2 className="font-medium text-slate-900 dark:text-white mb-2">
          Security Tips
        </h2>
        <ul className="text-sm text-slate-600 dark:text-slate-400 space-y-1">
          <li>- If you see a session you don&apos;t recognize, revoke it immediately</li>
          <li>- Use &quot;Sign out all other devices&quot; if you think your account may be compromised</li>
          <li>- Sessions expire automatically after 7 days of inactivity</li>
        </ul>
      </div>
    </div>
  );
}
