'use client';

/**
 * Admin KYC review queue page.
 *
 * KYC-04: Admin can view KYC submissions queue with pending status.
 * Shows list of submissions awaiting review with filtering and pagination.
 */

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';

// Types for the queue response
interface KYCQueueItem {
  id: string;
  userId: string;
  status: string;
  documentType: string;
  hasIdentityDocument: boolean;
  hasProofOfAddress: boolean;
  documentQualityScore: number | null;
  proofOfAddressQuality: number | null;
  accreditedInvestorAttestation: boolean;
  sanctionsCheckStatus: string;
  pepCheckStatus: string;
  user: {
    email: string;
    createdAt: string;
    profile: {
      firstName: string | null;
      lastName: string | null;
      nationality: string | null;
      city: string | null;
      country: string | null;
    } | null;
  } | null;
  createdAt: string;
  updatedAt: string;
}

interface KYCQueueResponse {
  items: KYCQueueItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface KYCStats {
  pending: number;
  under_review: number;
  approved: number;
  rejected: number;
  expired: number;
  total: number;
  needsAttention: number;
}

export default function KYCQueuePage() {
  const [items, setItems] = useState<KYCQueueItem[]>([]);
  const [stats, setStats] = useState<KYCStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Pagination and filter state
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'under_review'>('under_review');

  const fetchQueue = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const params = new URLSearchParams({
        'input': JSON.stringify({ json: { status: statusFilter, page, limit: 20 } }),
      });

      const response = await fetch(`/api/trpc/admin.getKYCQueue?${params}`);
      const result = await response.json();

      if (result?.result?.data?.json) {
        const data = result.result.data.json as KYCQueueResponse;
        setItems(data.items);
        setTotalPages(data.totalPages);
      } else if (result?.error) {
        setError(result.error.message ?? 'Failed to load queue');
      }
    } catch (err) {
      setError('Failed to load queue');
      console.error('Queue fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  const fetchStats = useCallback(async () => {
    try {
      const response = await fetch('/api/trpc/admin.getKYCStats');
      const result = await response.json();

      if (result?.result?.data?.json) {
        setStats(result.result.data.json as KYCStats);
      }
    } catch (err) {
      console.error('Stats fetch error:', err);
    }
  }, []);

  useEffect(() => {
    fetchQueue();
    fetchStats();
  }, [fetchQueue, fetchStats]);

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case 'pending':
        return 'bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400';
      case 'under_review':
        return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
      case 'approved':
        return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
      case 'rejected':
        return 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400';
      default:
        return 'bg-slate-100 text-slate-800 dark:bg-slate-700 dark:text-slate-300';
    }
  };

  const getCheckStatusBadge = (status: string) => {
    switch (status) {
      case 'passed':
        return <span className="text-green-600 dark:text-green-400">Passed</span>;
      case 'failed':
        return <span className="text-red-600 dark:text-red-400">Failed</span>;
      case 'pending':
        return <span className="text-yellow-600 dark:text-yellow-400">Pending</span>;
      default:
        return <span className="text-slate-400">N/A</span>;
    }
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            KYC Review Queue
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Review and approve investor KYC submissions
          </p>
        </div>
      </div>

      {/* Stats cards */}
      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-6 gap-4">
          <div className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-slate-200 dark:border-slate-700">
            <p className="text-sm text-slate-500 dark:text-slate-400">Pending</p>
            <p className="text-2xl font-semibold text-yellow-600 dark:text-yellow-400">
              {stats.pending}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-slate-200 dark:border-slate-700">
            <p className="text-sm text-slate-500 dark:text-slate-400">Under Review</p>
            <p className="text-2xl font-semibold text-blue-600 dark:text-blue-400">
              {stats.under_review}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-slate-200 dark:border-slate-700">
            <p className="text-sm text-slate-500 dark:text-slate-400">Approved</p>
            <p className="text-2xl font-semibold text-green-600 dark:text-green-400">
              {stats.approved}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-slate-200 dark:border-slate-700">
            <p className="text-sm text-slate-500 dark:text-slate-400">Rejected</p>
            <p className="text-2xl font-semibold text-red-600 dark:text-red-400">
              {stats.rejected}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-slate-200 dark:border-slate-700">
            <p className="text-sm text-slate-500 dark:text-slate-400">Total</p>
            <p className="text-2xl font-semibold text-slate-700 dark:text-slate-300">
              {stats.total}
            </p>
          </div>
          <div className="bg-white dark:bg-slate-800 rounded-lg p-4 border border-amber-200 dark:border-amber-700">
            <p className="text-sm text-slate-500 dark:text-slate-400">Needs Attention</p>
            <p className="text-2xl font-semibold text-amber-600 dark:text-amber-400">
              {stats.needsAttention}
            </p>
          </div>
        </div>
      )}

      {/* Filter tabs */}
      <div className="border-b border-slate-200 dark:border-slate-700">
        <nav className="-mb-px flex space-x-8">
          {[
            { value: 'under_review' as const, label: 'Under Review', count: stats?.under_review },
            { value: 'pending' as const, label: 'Pending', count: stats?.pending },
            { value: 'all' as const, label: 'All Active', count: (stats?.pending ?? 0) + (stats?.under_review ?? 0) },
          ].map((tab) => (
            <button
              key={tab.value}
              onClick={() => {
                setStatusFilter(tab.value);
                setPage(1);
              }}
              className={`py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                statusFilter === tab.value
                  ? 'border-blue-500 text-blue-600 dark:text-blue-400'
                  : 'border-transparent text-slate-500 hover:text-slate-700 hover:border-slate-300 dark:text-slate-400 dark:hover:text-slate-300'
              }`}
            >
              {tab.label}
              {tab.count !== undefined && (
                <span className={`ml-2 py-0.5 px-2.5 rounded-full text-xs ${
                  statusFilter === tab.value
                    ? 'bg-blue-100 text-blue-600 dark:bg-blue-900/50 dark:text-blue-400'
                    : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400'
                }`}>
                  {tab.count}
                </span>
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* Queue table */}
      <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
        {loading ? (
          <div className="p-8 text-center">
            <div className="inline-block h-6 w-6 animate-spin rounded-full border-2 border-solid border-blue-600 border-r-transparent" />
            <p className="mt-2 text-slate-500 dark:text-slate-400">Loading submissions...</p>
          </div>
        ) : error ? (
          <div className="p-8 text-center">
            <p className="text-red-600 dark:text-red-400">{error}</p>
            <button
              onClick={fetchQueue}
              className="mt-2 text-sm text-blue-600 hover:text-blue-700 dark:text-blue-400"
            >
              Try again
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-slate-500 dark:text-slate-400">No submissions in queue</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 dark:divide-slate-700">
              <thead className="bg-slate-50 dark:bg-slate-900/50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Applicant
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Documents
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Screening
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Submitted
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-700">
                {items.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50 dark:hover:bg-slate-700/50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div>
                        <p className="text-sm font-medium text-slate-900 dark:text-white">
                          {item.user?.profile?.firstName && item.user?.profile?.lastName
                            ? `${item.user.profile.firstName} ${item.user.profile.lastName}`
                            : 'No name'}
                        </p>
                        <p className="text-sm text-slate-500 dark:text-slate-400">
                          {item.user?.email ?? 'Unknown'}
                        </p>
                        {item.user?.profile?.country && (
                          <p className="text-xs text-slate-400 dark:text-slate-500">
                            {item.user.profile.city ? `${item.user.profile.city}, ` : ''}
                            {item.user.profile.country}
                          </p>
                        )}
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeClass(item.status)}`}>
                        {item.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className={item.hasIdentityDocument ? 'text-green-600' : 'text-slate-400'}>
                            {item.hasIdentityDocument ? 'ID' : '-'}
                          </span>
                          {item.documentQualityScore && (
                            <span className="text-xs text-slate-400">
                              {Math.round(item.documentQualityScore * 100)}%
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className={item.hasProofOfAddress ? 'text-green-600' : 'text-slate-400'}>
                            {item.hasProofOfAddress ? 'PoA' : '-'}
                          </span>
                          {item.proofOfAddressQuality && (
                            <span className="text-xs text-slate-400">
                              {Math.round(item.proofOfAddressQuality * 100)}%
                            </span>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm">
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 dark:text-slate-400 text-xs">Sanctions:</span>
                          {getCheckStatusBadge(item.sanctionsCheckStatus)}
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-slate-500 dark:text-slate-400 text-xs">PEP:</span>
                          {getCheckStatusBadge(item.pepCheckStatus)}
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500 dark:text-slate-400">
                      {formatDate(item.createdAt)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                      <Link
                        href={`/kyc-queue/${item.id}`}
                        className="inline-flex items-center px-3 py-1.5 border border-blue-600 text-blue-600 rounded-md hover:bg-blue-50 dark:border-blue-400 dark:text-blue-400 dark:hover:bg-blue-900/30 font-medium"
                      >
                        Review
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Page {page} of {totalPages}
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
                className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Previous
              </button>
              <button
                onClick={() => setPage(page + 1)}
                disabled={page === totalPages}
                className="px-3 py-1.5 text-sm border border-slate-300 dark:border-slate-600 rounded-md hover:bg-slate-50 dark:hover:bg-slate-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
