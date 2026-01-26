'use client';

/**
 * KYC Status Page.
 *
 * Shows current KYC submission status and history.
 * Allows users to track their verification progress.
 *
 * Meets KYC-01 through KYC-03 requirements.
 */

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';

interface KYCSubmission {
  id: string;
  status: 'pending' | 'under_review' | 'approved' | 'rejected' | 'expired';
  documentType: string;
  hasIdentityDocument: boolean;
  hasProofOfAddress: boolean;
  documentQualityScore: number | null;
  proofOfAddressQuality: number | null;
  accreditedInvestorAttestation: boolean;
  rejectionReason: string | null;
  createdAt: string;
  updatedAt: string;
  expiresAt: string | null;
}

export default function KYCStatusPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentSubmission, setCurrentSubmission] = useState<KYCSubmission | null>(null);
  const [history, setHistory] = useState<KYCSubmission[]>([]);

  const fetchKYCStatus = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);

      // Fetch current submission
      const currentRes = await fetch('/api/trpc/kyc.getCurrentSubmission', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });
      const currentData = await currentRes.json();

      if (currentData.error) {
        throw new Error(currentData.error.message);
      }

      setCurrentSubmission(currentData.result?.data || null);

      // Fetch history
      const historyRes = await fetch('/api/trpc/kyc.getHistory', {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });
      const historyData = await historyRes.json();

      if (!historyData.error && historyData.result?.data) {
        setHistory(historyData.result.data);
      }
    } catch (err) {
      console.error('Failed to fetch KYC status:', err);
      setError(err instanceof Error ? err.message : 'Failed to load KYC status');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchKYCStatus();
  }, [fetchKYCStatus]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="animate-pulse">
          <div className="h-8 bg-slate-200 dark:bg-slate-700 rounded w-1/3 mb-4" />
          <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-2/3 mb-8" />
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow p-6">
            <div className="h-6 bg-slate-200 dark:bg-slate-700 rounded w-1/4 mb-4" />
            <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-full mb-2" />
            <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-3/4" />
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="max-w-3xl mx-auto">
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-6">
          <h2 className="text-lg font-semibold text-red-700 dark:text-red-400 mb-2">
            Error Loading KYC Status
          </h2>
          <p className="text-red-600 dark:text-red-300 mb-4">{error}</p>
          <button
            onClick={fetchKYCStatus}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-lg"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white mb-2">
            KYC Verification Status
          </h1>
          <p className="text-slate-600 dark:text-slate-400">
            Track the status of your identity verification.
          </p>
        </div>
        {(!currentSubmission || currentSubmission.status === 'rejected') && (
          <button
            onClick={() => router.push('/kyc/upload')}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium"
          >
            {currentSubmission?.status === 'rejected' ? 'Resubmit' : 'Start Verification'}
          </button>
        )}
      </div>

      {/* No Submission */}
      {!currentSubmission && history.length === 0 && (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow p-8 text-center">
          <svg
            className="mx-auto h-16 w-16 text-slate-400 mb-4"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={1.5}
              d="M10 6H5a2 2 0 00-2 2v9a2 2 0 002 2h14a2 2 0 002-2V8a2 2 0 00-2-2h-5m-4 0V5a2 2 0 114 0v1m-4 0a2 2 0 104 0m-5 8a2 2 0 100-4 2 2 0 000 4zm0 0c1.306 0 2.417.835 2.83 2M9 14a3.001 3.001 0 00-2.83 2M15 11h3m-3 4h2"
            />
          </svg>
          <h2 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
            No Verification Submitted
          </h2>
          <p className="text-slate-600 dark:text-slate-400 mb-6">
            Complete identity verification to start investing. This is required by regulatory
            requirements.
          </p>
          <button
            onClick={() => router.push('/kyc/upload')}
            className="px-6 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-medium"
          >
            Start KYC Verification
          </button>
        </div>
      )}

      {/* Current Submission */}
      {currentSubmission && (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow mb-6">
          <div className="p-6 border-b border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
                Current Submission
              </h2>
              <StatusBadge status={currentSubmission.status} />
            </div>
          </div>

          <div className="p-6">
            {/* Status-specific content */}
            {currentSubmission.status === 'pending' && (
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0 w-10 h-10 bg-amber-100 dark:bg-amber-900/30 rounded-full flex items-center justify-center">
                  <svg
                    className="w-5 h-5 text-amber-600 dark:text-amber-400"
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
                <div>
                  <h3 className="font-medium text-slate-900 dark:text-white">
                    Incomplete Submission
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    Your verification is not complete. Please upload all required documents.
                  </p>
                  <div className="mt-4 space-y-2">
                    <DocumentStatus
                      label="Identity Document"
                      uploaded={currentSubmission.hasIdentityDocument}
                    />
                    <DocumentStatus
                      label="Proof of Address"
                      uploaded={currentSubmission.hasProofOfAddress}
                    />
                  </div>
                  <button
                    onClick={() => router.push('/kyc/upload')}
                    className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
                  >
                    Continue Upload
                  </button>
                </div>
              </div>
            )}

            {currentSubmission.status === 'under_review' && (
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0 w-10 h-10 bg-blue-100 dark:bg-blue-900/30 rounded-full flex items-center justify-center">
                  <svg
                    className="w-5 h-5 text-blue-600 dark:text-blue-400 animate-spin"
                    fill="none"
                    viewBox="0 0 24 24"
                  >
                    <circle
                      className="opacity-25"
                      cx="12"
                      cy="12"
                      r="10"
                      stroke="currentColor"
                      strokeWidth="4"
                    />
                    <path
                      className="opacity-75"
                      fill="currentColor"
                      d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                    />
                  </svg>
                </div>
                <div>
                  <h3 className="font-medium text-slate-900 dark:text-white">
                    Under Review
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    Your documents are being reviewed by our compliance team. This typically
                    takes 1-2 business days.
                  </p>
                  <div className="mt-4 flex items-center text-sm text-slate-500 dark:text-slate-400">
                    <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                      />
                    </svg>
                    Submitted on {new Date(currentSubmission.createdAt).toLocaleDateString()}
                  </div>
                </div>
              </div>
            )}

            {currentSubmission.status === 'approved' && (
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0 w-10 h-10 bg-green-100 dark:bg-green-900/30 rounded-full flex items-center justify-center">
                  <svg
                    className="w-5 h-5 text-green-600 dark:text-green-400"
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
                <div>
                  <h3 className="font-medium text-slate-900 dark:text-white">Verified</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    Your identity has been verified. You can now access all investment features.
                  </p>
                  {currentSubmission.expiresAt && (
                    <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                      Valid until: {new Date(currentSubmission.expiresAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>
            )}

            {currentSubmission.status === 'rejected' && (
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0 w-10 h-10 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
                  <svg
                    className="w-5 h-5 text-red-600 dark:text-red-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </div>
                <div>
                  <h3 className="font-medium text-slate-900 dark:text-white">Rejected</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    Your submission was not approved. Please review the reason below and
                    submit new documents.
                  </p>
                  {currentSubmission.rejectionReason && (
                    <div className="mt-3 p-3 bg-red-50 dark:bg-red-900/20 rounded-lg">
                      <p className="text-sm font-medium text-red-700 dark:text-red-400">
                        Reason for rejection:
                      </p>
                      <p className="text-sm text-red-600 dark:text-red-300 mt-1">
                        {currentSubmission.rejectionReason}
                      </p>
                    </div>
                  )}
                  <button
                    onClick={() => router.push('/kyc/upload')}
                    className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
                  >
                    Submit New Documents
                  </button>
                </div>
              </div>
            )}

            {currentSubmission.status === 'expired' && (
              <div className="flex items-start space-x-4">
                <div className="flex-shrink-0 w-10 h-10 bg-orange-100 dark:bg-orange-900/30 rounded-full flex items-center justify-center">
                  <svg
                    className="w-5 h-5 text-orange-600 dark:text-orange-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                </div>
                <div>
                  <h3 className="font-medium text-slate-900 dark:text-white">Expired</h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                    Your KYC verification has expired. Please submit new documents to continue
                    investing.
                  </p>
                  <button
                    onClick={() => router.push('/kyc/upload')}
                    className="mt-4 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-lg text-sm font-medium"
                  >
                    Re-verify Identity
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Document Quality Info */}
          {(currentSubmission.documentQualityScore || currentSubmission.proofOfAddressQuality) && (
            <div className="px-6 pb-6">
              <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
                <h4 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                  Document Quality
                </h4>
                <div className="grid grid-cols-2 gap-4">
                  {currentSubmission.documentQualityScore !== null && (
                    <QualityScoreDisplay
                      label="Identity Document"
                      score={currentSubmission.documentQualityScore}
                    />
                  )}
                  {currentSubmission.proofOfAddressQuality !== null && (
                    <QualityScoreDisplay
                      label="Proof of Address"
                      score={currentSubmission.proofOfAddressQuality}
                    />
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* History */}
      {history.length > 1 && (
        <div className="bg-white dark:bg-slate-800 rounded-lg shadow">
          <div className="p-6 border-b border-slate-200 dark:border-slate-700">
            <h2 className="text-lg font-semibold text-slate-900 dark:text-white">
              Submission History
            </h2>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-700">
            {history.slice(1).map((submission) => (
              <div key={submission.id} className="p-6 flex items-center justify-between">
                <div>
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    {submission.documentType.replace('_', ' ').replace(/\b\w/g, (c) => c.toUpperCase())}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                    Submitted {new Date(submission.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <StatusBadge status={submission.status} small />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// HELPER COMPONENTS
// ============================================================================

function StatusBadge({
  status,
  small = false,
}: {
  status: string;
  small?: boolean;
}) {
  const styles: Record<string, string> = {
    pending: 'bg-amber-100 text-amber-800 dark:bg-amber-900/30 dark:text-amber-400',
    under_review: 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400',
    approved: 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400',
    rejected: 'bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400',
    expired: 'bg-orange-100 text-orange-800 dark:bg-orange-900/30 dark:text-orange-400',
  };

  const labels: Record<string, string> = {
    pending: 'Pending',
    under_review: 'Under Review',
    approved: 'Approved',
    rejected: 'Rejected',
    expired: 'Expired',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full font-medium ${
        small ? 'px-2 py-0.5 text-xs' : 'px-3 py-1 text-sm'
      } ${styles[status] || styles.pending}`}
    >
      {labels[status] || status}
    </span>
  );
}

function DocumentStatus({ label, uploaded }: { label: string; uploaded: boolean }) {
  return (
    <div className="flex items-center text-sm">
      {uploaded ? (
        <svg
          className="w-4 h-4 text-green-500 mr-2"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg
          className="w-4 h-4 text-slate-400 mr-2"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={2}
            d="M12 9v3m0 0v3m0-3h3m-3 0H9m12 0a9 9 0 11-18 0 9 9 0 0118 0z"
          />
        </svg>
      )}
      <span className={uploaded ? 'text-slate-700 dark:text-slate-300' : 'text-slate-500'}>
        {label}
      </span>
      {!uploaded && (
        <span className="ml-2 text-xs text-amber-600 dark:text-amber-400">Required</span>
      )}
    </div>
  );
}

function QualityScoreDisplay({ label, score }: { label: string; score: number }) {
  const getScoreColor = (s: number) => {
    if (s >= 70) return 'text-green-600 dark:text-green-400';
    if (s >= 50) return 'text-amber-600 dark:text-amber-400';
    return 'text-red-600 dark:text-red-400';
  };

  const getBarColor = (s: number) => {
    if (s >= 70) return 'bg-green-500';
    if (s >= 50) return 'bg-amber-500';
    return 'bg-red-500';
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <span className="text-xs text-slate-500 dark:text-slate-400">{label}</span>
        <span className={`text-xs font-medium ${getScoreColor(score)}`}>{score}%</span>
      </div>
      <div className="h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
        <div
          className={`h-full ${getBarColor(score)} transition-all`}
          style={{ width: `${score}%` }}
        />
      </div>
    </div>
  );
}
