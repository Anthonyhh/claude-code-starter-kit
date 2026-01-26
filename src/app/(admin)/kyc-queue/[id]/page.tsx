'use client';

/**
 * Admin KYC submission detail/review page.
 *
 * KYC-05: Admin can approve, reject, or request additional documents.
 * KYC-06: User receives notification on KYC status change.
 *
 * Shows full submission details with document previews and action buttons.
 */

import { useState, useEffect, useCallback, use } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

// Types for submission details
interface KYCSubmissionDetail {
  id: string;
  userId: string;
  status: string;
  documentType: string;
  identityDocumentUrl: string | null;
  identityDocumentStoragePath: string | null;
  documentQualityScore: number | null;
  proofOfAddressUrl: string | null;
  proofOfAddressStoragePath: string | null;
  proofOfAddressQuality: number | null;
  accreditedInvestorAttestation: boolean;
  sanctionsCheckStatus: string;
  sanctionsCheckDate: string | null;
  pepCheckStatus: string;
  pepCheckDate: string | null;
  reviewerId: string | null;
  reviewedAt: string | null;
  rejectionReason: string | null;
  expiresAt: string | null;
  user: {
    id: string;
    email: string;
    phone: string | null;
    status: string;
    createdAt: string;
    profile: {
      firstName: string | null;
      lastName: string | null;
      dateOfBirth: string | null;
      nationality: string | null;
      addressLine1: string | null;
      addressLine2: string | null;
      city: string | null;
      state: string | null;
      postalCode: string | null;
      country: string | null;
    } | null;
  } | null;
  reviewer: {
    id: string;
    email: string;
  } | null;
  createdAt: string;
  updatedAt: string;
}

export default function KYCReviewPage(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
  const router = useRouter();
  const [submission, setSubmission] = useState<KYCSubmissionDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Action states
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [showMoreInfoModal, setShowMoreInfoModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [moreInfoMessage, setMoreInfoMessage] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);

  const fetchSubmission = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const queryParams = new URLSearchParams({
        'input': JSON.stringify({ json: { submissionId: params.id } }),
      });

      const response = await fetch(`/api/trpc/admin.getKYCSubmission?${queryParams}`);
      const result = await response.json();

      if (result?.result?.data?.json) {
        setSubmission(result.result.data.json as KYCSubmissionDetail);
      } else if (result?.error) {
        setError(result.error.message ?? 'Failed to load submission');
      }
    } catch (err) {
      setError('Failed to load submission');
      console.error('Submission fetch error:', err);
    } finally {
      setLoading(false);
    }
  }, [params.id]);

  useEffect(() => {
    fetchSubmission();
  }, [fetchSubmission]);

  const handleApprove = async () => {
    setActionLoading('approve');
    setActionError(null);

    try {
      const response = await fetch('/api/trpc/admin.approveKYC', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ json: { submissionId: params.id } }),
      });

      const result = await response.json();

      if (result?.result?.data?.json?.success) {
        router.push('/kyc-queue?approved=true');
      } else if (result?.error) {
        setActionError(result.error.message ?? 'Failed to approve');
      }
    } catch (err) {
      setActionError('Failed to approve submission');
      console.error('Approve error:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleReject = async () => {
    if (rejectReason.length < 10) {
      setActionError('Please provide a detailed reason (minimum 10 characters)');
      return;
    }

    setActionLoading('reject');
    setActionError(null);

    try {
      const response = await fetch('/api/trpc/admin.rejectKYC', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ json: { submissionId: params.id, reason: rejectReason } }),
      });

      const result = await response.json();

      if (result?.result?.data?.json?.success) {
        router.push('/kyc-queue?rejected=true');
      } else if (result?.error) {
        setActionError(result.error.message ?? 'Failed to reject');
      }
    } catch (err) {
      setActionError('Failed to reject submission');
      console.error('Reject error:', err);
    } finally {
      setActionLoading(null);
    }
  };

  const handleRequestMoreInfo = async () => {
    if (moreInfoMessage.length < 10) {
      setActionError('Please provide detailed instructions (minimum 10 characters)');
      return;
    }

    setActionLoading('moreInfo');
    setActionError(null);

    try {
      const response = await fetch('/api/trpc/admin.requestMoreInfo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ json: { submissionId: params.id, message: moreInfoMessage } }),
      });

      const result = await response.json();

      if (result?.result?.data?.json?.success) {
        router.push('/kyc-queue?moreInfo=true');
      } else if (result?.error) {
        setActionError(result.error.message ?? 'Failed to request more info');
      }
    } catch (err) {
      setActionError('Failed to request more info');
      console.error('More info error:', err);
    } finally {
      setActionLoading(null);
    }
  };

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
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
            Passed
          </span>
        );
      case 'failed':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
            Failed
          </span>
        );
      case 'pending':
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800 dark:bg-yellow-900/30 dark:text-yellow-400">
            Pending
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400">
            N/A
          </span>
        );
    }
  };

  const formatDate = (dateString: string | null) => {
    if (!dateString) return '-';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const canReview = submission?.status === 'pending' || submission?.status === 'under_review';

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-center">
          <div className="inline-block h-8 w-8 animate-spin rounded-full border-4 border-solid border-blue-600 border-r-transparent" />
          <p className="mt-2 text-slate-500 dark:text-slate-400">Loading submission...</p>
        </div>
      </div>
    );
  }

  if (error || !submission) {
    return (
      <div className="bg-white dark:bg-slate-800 rounded-lg p-8 text-center border border-slate-200 dark:border-slate-700">
        <p className="text-red-600 dark:text-red-400">{error ?? 'Submission not found'}</p>
        <Link
          href="/kyc-queue"
          className="mt-4 inline-block text-blue-600 hover:text-blue-700 dark:text-blue-400"
        >
          Back to Queue
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <Link
              href="/kyc-queue"
              className="text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </Link>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              KYC Review
            </h1>
            <span className={`inline-flex px-3 py-1 rounded-full text-sm font-medium ${getStatusBadgeClass(submission.status)}`}>
              {submission.status.replace('_', ' ')}
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Submission ID: {submission.id}
          </p>
        </div>

        {/* Action buttons */}
        {canReview && (
          <div className="flex flex-wrap gap-2">
            <button
              onClick={handleApprove}
              disabled={actionLoading !== null}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm"
            >
              {actionLoading === 'approve' ? 'Approving...' : 'Approve'}
            </button>
            <button
              onClick={() => setShowMoreInfoModal(true)}
              disabled={actionLoading !== null}
              className="px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm"
            >
              Request Info
            </button>
            <button
              onClick={() => setShowRejectModal(true)}
              disabled={actionLoading !== null}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium text-sm"
            >
              Reject
            </button>
          </div>
        )}
      </div>

      {/* Action error */}
      {actionError && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4">
          <p className="text-red-700 dark:text-red-400">{actionError}</p>
        </div>
      )}

      {/* Previous rejection reason */}
      {submission.rejectionReason && submission.status === 'pending' && (
        <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4">
          <h3 className="font-medium text-amber-800 dark:text-amber-300">Previous Feedback</h3>
          <p className="mt-1 text-amber-700 dark:text-amber-400">{submission.rejectionReason}</p>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left column - Documents */}
        <div className="lg:col-span-2 space-y-6">
          {/* Identity Document */}
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-medium text-slate-900 dark:text-white">
                  Identity Document
                </h2>
                <span className="text-sm text-slate-500 dark:text-slate-400 capitalize">
                  {submission.documentType.replace('_', ' ')}
                </span>
              </div>
              {submission.documentQualityScore && (
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Quality Score: {Math.round(submission.documentQualityScore * 100)}%
                </p>
              )}
            </div>
            <div className="p-6">
              {submission.identityDocumentUrl ? (
                <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-900 rounded-lg overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={submission.identityDocumentUrl}
                    alt="Identity Document"
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-900 rounded-lg flex items-center justify-center">
                  <p className="text-slate-400">No document uploaded</p>
                </div>
              )}
            </div>
          </div>

          {/* Proof of Address */}
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700">
              <h2 className="text-lg font-medium text-slate-900 dark:text-white">
                Proof of Address
              </h2>
              {submission.proofOfAddressQuality && (
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  Quality Score: {Math.round(submission.proofOfAddressQuality * 100)}%
                </p>
              )}
            </div>
            <div className="p-6">
              {submission.proofOfAddressUrl ? (
                <div className="relative aspect-[4/3] bg-slate-100 dark:bg-slate-900 rounded-lg overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={submission.proofOfAddressUrl}
                    alt="Proof of Address"
                    className="w-full h-full object-contain"
                  />
                </div>
              ) : (
                <div className="aspect-[4/3] bg-slate-100 dark:bg-slate-900 rounded-lg flex items-center justify-center">
                  <p className="text-slate-400">No document uploaded</p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right column - Info */}
        <div className="space-y-6">
          {/* User Info */}
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-lg font-medium text-slate-900 dark:text-white mb-4">
              Applicant Details
            </h2>
            <dl className="space-y-3">
              <div>
                <dt className="text-sm text-slate-500 dark:text-slate-400">Name</dt>
                <dd className="text-sm font-medium text-slate-900 dark:text-white">
                  {submission.user?.profile?.firstName && submission.user?.profile?.lastName
                    ? `${submission.user.profile.firstName} ${submission.user.profile.lastName}`
                    : 'Not provided'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500 dark:text-slate-400">Email</dt>
                <dd className="text-sm font-medium text-slate-900 dark:text-white">
                  {submission.user?.email ?? '-'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500 dark:text-slate-400">Phone</dt>
                <dd className="text-sm font-medium text-slate-900 dark:text-white">
                  {submission.user?.phone ?? '-'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500 dark:text-slate-400">Date of Birth</dt>
                <dd className="text-sm font-medium text-slate-900 dark:text-white">
                  {submission.user?.profile?.dateOfBirth
                    ? new Date(submission.user.profile.dateOfBirth).toLocaleDateString()
                    : '-'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500 dark:text-slate-400">Nationality</dt>
                <dd className="text-sm font-medium text-slate-900 dark:text-white">
                  {submission.user?.profile?.nationality ?? '-'}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500 dark:text-slate-400">Address</dt>
                <dd className="text-sm font-medium text-slate-900 dark:text-white">
                  {submission.user?.profile?.addressLine1 ? (
                    <>
                      {submission.user.profile.addressLine1}
                      {submission.user.profile.addressLine2 && (
                        <>, {submission.user.profile.addressLine2}</>
                      )}
                      <br />
                      {submission.user.profile.city && `${submission.user.profile.city}, `}
                      {submission.user.profile.state && `${submission.user.profile.state} `}
                      {submission.user.profile.postalCode}
                      <br />
                      {submission.user.profile.country}
                    </>
                  ) : (
                    '-'
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500 dark:text-slate-400">Account Created</dt>
                <dd className="text-sm font-medium text-slate-900 dark:text-white">
                  {formatDate(submission.user?.createdAt ?? null)}
                </dd>
              </div>
            </dl>
          </div>

          {/* Compliance Checks */}
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-lg font-medium text-slate-900 dark:text-white mb-4">
              Compliance Screening
            </h2>
            <dl className="space-y-4">
              <div className="flex items-center justify-between">
                <dt className="text-sm text-slate-500 dark:text-slate-400">Sanctions Check</dt>
                <dd>{getCheckStatusBadge(submission.sanctionsCheckStatus)}</dd>
              </div>
              {submission.sanctionsCheckDate && (
                <p className="text-xs text-slate-400 -mt-2">
                  Checked: {formatDate(submission.sanctionsCheckDate)}
                </p>
              )}
              <div className="flex items-center justify-between">
                <dt className="text-sm text-slate-500 dark:text-slate-400">PEP Check</dt>
                <dd>{getCheckStatusBadge(submission.pepCheckStatus)}</dd>
              </div>
              {submission.pepCheckDate && (
                <p className="text-xs text-slate-400 -mt-2">
                  Checked: {formatDate(submission.pepCheckDate)}
                </p>
              )}
              <div className="flex items-center justify-between">
                <dt className="text-sm text-slate-500 dark:text-slate-400">Accredited Investor</dt>
                <dd>
                  {submission.accreditedInvestorAttestation ? (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400">
                      Attested
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-400">
                      Not Attested
                    </span>
                  )}
                </dd>
              </div>
            </dl>
          </div>

          {/* Submission Timeline */}
          <div className="bg-white dark:bg-slate-800 rounded-lg border border-slate-200 dark:border-slate-700 p-6">
            <h2 className="text-lg font-medium text-slate-900 dark:text-white mb-4">
              Timeline
            </h2>
            <dl className="space-y-3">
              <div>
                <dt className="text-sm text-slate-500 dark:text-slate-400">Submitted</dt>
                <dd className="text-sm font-medium text-slate-900 dark:text-white">
                  {formatDate(submission.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-sm text-slate-500 dark:text-slate-400">Last Updated</dt>
                <dd className="text-sm font-medium text-slate-900 dark:text-white">
                  {formatDate(submission.updatedAt)}
                </dd>
              </div>
              {submission.reviewedAt && (
                <div>
                  <dt className="text-sm text-slate-500 dark:text-slate-400">Reviewed</dt>
                  <dd className="text-sm font-medium text-slate-900 dark:text-white">
                    {formatDate(submission.reviewedAt)}
                    {submission.reviewer && (
                      <span className="text-slate-500 dark:text-slate-400">
                        {' '}by {submission.reviewer.email}
                      </span>
                    )}
                  </dd>
                </div>
              )}
              {submission.expiresAt && (
                <div>
                  <dt className="text-sm text-slate-500 dark:text-slate-400">Expires</dt>
                  <dd className="text-sm font-medium text-slate-900 dark:text-white">
                    {formatDate(submission.expiresAt)}
                  </dd>
                </div>
              )}
            </dl>
          </div>
        </div>
      </div>

      {/* Reject Modal */}
      {showRejectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-4">
              Reject Submission
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
              Please provide a reason for rejection. The user will be able to resubmit with corrected documents.
            </p>
            <textarea
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Enter rejection reason..."
              className="w-full px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-red-500 focus:border-transparent resize-none"
              rows={4}
            />
            <p className="text-xs text-slate-400 mt-1">Minimum 10 characters</p>
            <div className="flex justify-end gap-3 mt-4">
              <button
                onClick={() => {
                  setShowRejectModal(false);
                  setRejectReason('');
                  setActionError(null);
                }}
                className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleReject}
                disabled={actionLoading === 'reject' || rejectReason.length < 10}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {actionLoading === 'reject' ? 'Rejecting...' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* More Info Modal */}
      {showMoreInfoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white dark:bg-slate-800 rounded-lg shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-4">
              Request Additional Information
            </h3>
            <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
              Describe what additional documents or information is needed from the user.
            </p>
            <textarea
              value={moreInfoMessage}
              onChange={(e) => setMoreInfoMessage(e.target.value)}
              placeholder="Enter instructions for the user..."
              className="w-full px-4 py-3 rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white placeholder-slate-400 focus:ring-2 focus:ring-yellow-500 focus:border-transparent resize-none"
              rows={4}
            />
            <p className="text-xs text-slate-400 mt-1">Minimum 10 characters</p>
            <div className="flex justify-end gap-3 mt-4">
              <button
                onClick={() => {
                  setShowMoreInfoModal(false);
                  setMoreInfoMessage('');
                  setActionError(null);
                }}
                className="px-4 py-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg"
              >
                Cancel
              </button>
              <button
                onClick={handleRequestMoreInfo}
                disabled={actionLoading === 'moreInfo' || moreInfoMessage.length < 10}
                className="px-4 py-2 bg-yellow-500 text-white rounded-lg hover:bg-yellow-600 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {actionLoading === 'moreInfo' ? 'Sending...' : 'Send Request'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
