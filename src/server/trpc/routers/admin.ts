/**
 * Admin tRPC router for KYC review and management.
 *
 * Provides procedures for:
 * - KYC-04: Admin can view KYC submissions queue
 * - KYC-05: Admin can approve, reject, or request additional documents
 * - KYC-06: User receives notification on KYC status change
 * - KYC-11: Rejected users can resubmit with corrected documents
 *
 * All admin actions are logged in the audit trail.
 */

import { z } from 'zod';
import { router, adminProcedure } from '../trpc';
import { TRPCError } from '@trpc/server';
import { auditLog, AuditAction, EntityType } from '@/lib/audit';
import { sendKYCStatusEmail, type KYCNotificationStatus } from '@/lib/notifications';

// ============================================================================
// INPUT SCHEMAS
// ============================================================================

/**
 * Schema for filtering KYC queue.
 */
const KYCQueueFilterSchema = z.object({
  status: z.enum(['pending', 'under_review', 'all']).default('under_review'),
  page: z.number().min(1).default(1),
  limit: z.number().min(1).max(100).default(20),
  sortBy: z.enum(['created_at', 'updated_at']).default('created_at'),
  sortOrder: z.enum(['asc', 'desc']).default('asc'),
});

/**
 * Schema for approving KYC submission.
 */
const ApproveKYCSchema = z.object({
  submissionId: z.string().uuid(),
});

/**
 * Schema for rejecting KYC submission.
 */
const RejectKYCSchema = z.object({
  submissionId: z.string().uuid(),
  reason: z.string().min(10, 'Please provide a detailed reason (min 10 characters)'),
});

/**
 * Schema for requesting additional information.
 */
const RequestMoreInfoSchema = z.object({
  submissionId: z.string().uuid(),
  message: z.string().min(10, 'Please provide detailed instructions (min 10 characters)'),
});

// ============================================================================
// ADMIN ROUTER
// ============================================================================

export const adminRouter = router({
  // =========================================================================
  // KYC QUEUE
  // =========================================================================

  /**
   * Get KYC submissions queue for review.
   * Returns paginated list of submissions with user info and screening results.
   */
  getKYCQueue: adminProcedure
    .input(KYCQueueFilterSchema)
    .query(async ({ ctx, input }) => {
      // Build status filter
      const statusFilter =
        input.status === 'all'
          ? ['pending', 'under_review']
          : [input.status];

      // Calculate offset for pagination
      const offset = (input.page - 1) * input.limit;

      // Fetch submissions with user info
      const { data: submissions, error, count } = await ctx.adminSupabase
        .from('kyc_submissions')
        .select(
          `
          *,
          user:users!kyc_submissions_user_id_fkey (
            id,
            email,
            created_at,
            profile:profiles (
              first_name,
              last_name,
              date_of_birth,
              nationality,
              city,
              country
            )
          )
        `,
          { count: 'exact' }
        )
        .eq('tenant_id', ctx.tenantId)
        .in('status', statusFilter)
        .order(input.sortBy, { ascending: input.sortOrder === 'asc' })
        .range(offset, offset + input.limit - 1);

      if (error) {
        console.error('[Admin] Failed to fetch KYC queue:', error);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to fetch KYC queue',
        });
      }

      // Transform submissions for response
      const items = (submissions ?? []).map((s) => ({
        id: s.id,
        userId: s.user_id,
        status: s.status,
        documentType: s.document_type,
        hasIdentityDocument: !!s.document_url,
        hasProofOfAddress: !!s.proof_of_address_url,
        documentQualityScore: s.document_quality_score,
        proofOfAddressQuality: s.proof_of_address_quality,
        accreditedInvestorAttestation: s.accredited_investor_attestation,
        // Screening results
        sanctionsCheckStatus: s.sanctions_check_status,
        sanctionsCheckDate: s.sanctions_check_date,
        pepCheckStatus: s.pep_check_status,
        pepCheckDate: s.pep_check_date,
        // User info (handle nested user type)
        user: s.user && !Array.isArray(s.user) ? {
          email: s.user.email,
          createdAt: s.user.created_at,
          profile: s.user.profile && !Array.isArray(s.user.profile) ? {
            firstName: s.user.profile.first_name,
            lastName: s.user.profile.last_name,
            dateOfBirth: s.user.profile.date_of_birth,
            nationality: s.user.profile.nationality,
            city: s.user.profile.city,
            country: s.user.profile.country,
          } : null,
        } : null,
        // Timestamps
        createdAt: s.created_at,
        updatedAt: s.updated_at,
      }));

      return {
        items,
        total: count ?? 0,
        page: input.page,
        limit: input.limit,
        totalPages: Math.ceil((count ?? 0) / input.limit),
      };
    }),

  /**
   * Get a single KYC submission with full details for review.
   * Includes document URLs (signed for secure viewing).
   */
  getKYCSubmission: adminProcedure
    .input(z.object({ submissionId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { data: submission, error } = await ctx.adminSupabase
        .from('kyc_submissions')
        .select(
          `
          *,
          user:users!kyc_submissions_user_id_fkey (
            id,
            email,
            phone,
            status,
            created_at,
            profile:profiles (
              first_name,
              last_name,
              date_of_birth,
              nationality,
              address_line_1,
              address_line_2,
              city,
              state,
              postal_code,
              country
            )
          ),
          reviewer:users!kyc_submissions_reviewer_id_fkey (
            id,
            email
          )
        `
        )
        .eq('id', input.submissionId)
        .eq('tenant_id', ctx.tenantId)
        .single();

      if (error || !submission) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Submission not found',
        });
      }

      // Generate signed URLs for document viewing
      let identityDocumentUrl: string | null = null;
      let proofOfAddressUrl: string | null = null;

      if (submission.document_url) {
        const { data: signedUrl } = await ctx.adminSupabase.storage
          .from('kyc-documents')
          .createSignedUrl(submission.document_url, 3600); // 1 hour expiry
        identityDocumentUrl = signedUrl?.signedUrl ?? null;
      }

      if (submission.proof_of_address_url) {
        const { data: signedUrl } = await ctx.adminSupabase.storage
          .from('kyc-documents')
          .createSignedUrl(submission.proof_of_address_url, 3600);
        proofOfAddressUrl = signedUrl?.signedUrl ?? null;
      }

      // Handle nested user and reviewer types
      const userData = submission.user && !Array.isArray(submission.user) ? submission.user : null;
      const reviewerData = submission.reviewer && !Array.isArray(submission.reviewer) ? submission.reviewer : null;
      const profileData = userData?.profile && !Array.isArray(userData.profile) ? userData.profile : null;

      return {
        id: submission.id,
        userId: submission.user_id,
        status: submission.status,
        documentType: submission.document_type,
        // Documents
        identityDocumentUrl,
        identityDocumentStoragePath: submission.document_url,
        documentQualityScore: submission.document_quality_score,
        proofOfAddressUrl,
        proofOfAddressStoragePath: submission.proof_of_address_url,
        proofOfAddressQuality: submission.proof_of_address_quality,
        // Attestation
        accreditedInvestorAttestation: submission.accredited_investor_attestation,
        // Screening
        sanctionsCheckStatus: submission.sanctions_check_status,
        sanctionsCheckDate: submission.sanctions_check_date,
        pepCheckStatus: submission.pep_check_status,
        pepCheckDate: submission.pep_check_date,
        // Review info
        reviewerId: submission.reviewer_id,
        reviewedAt: submission.reviewed_at,
        rejectionReason: submission.rejection_reason,
        expiresAt: submission.expires_at,
        // User details
        user: userData ? {
          id: userData.id,
          email: userData.email,
          phone: (userData as { phone?: string | null }).phone,
          status: (userData as { status?: string }).status,
          createdAt: userData.created_at,
          profile: profileData ? {
            firstName: profileData.first_name,
            lastName: profileData.last_name,
            dateOfBirth: profileData.date_of_birth,
            nationality: profileData.nationality,
            addressLine1: profileData.address_line_1,
            addressLine2: profileData.address_line_2,
            city: profileData.city,
            state: profileData.state,
            postalCode: profileData.postal_code,
            country: profileData.country,
          } : null,
        } : null,
        // Reviewer
        reviewer: reviewerData ? {
          id: reviewerData.id,
          email: reviewerData.email,
        } : null,
        // Timestamps
        createdAt: submission.created_at,
        updatedAt: submission.updated_at,
      };
    }),

  // =========================================================================
  // KYC REVIEW ACTIONS
  // =========================================================================

  /**
   * Approve a KYC submission.
   * Sets status to 'approved', records reviewer, and sets 12-month expiry.
   * Sends approval notification email to user.
   */
  approveKYC: adminProcedure
    .input(ApproveKYCSchema)
    .mutation(async ({ ctx, input }) => {
      // Fetch submission
      const { data: submission, error: fetchError } = await ctx.adminSupabase
        .from('kyc_submissions')
        .select('id, user_id, status')
        .eq('id', input.submissionId)
        .eq('tenant_id', ctx.tenantId)
        .single();

      if (fetchError || !submission) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Submission not found',
        });
      }

      if (submission.status !== 'under_review' && submission.status !== 'pending') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `Cannot approve submission with status: ${submission.status}`,
        });
      }

      // Calculate 12-month expiry (Saudi CMA compliance)
      const expiresAt = new Date();
      expiresAt.setMonth(expiresAt.getMonth() + 12);

      // Update submission
      const { error: updateError } = await ctx.adminSupabase
        .from('kyc_submissions')
        .update({
          status: 'approved',
          reviewer_id: ctx.user.id,
          reviewed_at: new Date().toISOString(),
          expires_at: expiresAt.toISOString(),
          rejection_reason: null, // Clear any previous rejection reason
        })
        .eq('id', input.submissionId);

      if (updateError) {
        console.error('[Admin] Failed to approve KYC:', updateError);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to approve submission',
        });
      }

      // Update user status to active
      await ctx.adminSupabase
        .from('users')
        .update({ status: 'active' })
        .eq('id', submission.user_id);

      // Fetch user for notification
      const { data: userData } = await ctx.adminSupabase
        .from('users')
        .select('email, profile:profiles(first_name)')
        .eq('id', submission.user_id)
        .single();

      // Send notification email
      if (userData) {
        const profile = userData.profile && !Array.isArray(userData.profile) ? userData.profile : null;
        await sendKYCStatusEmail({
          to: { email: userData.email },
          status: 'approved' as KYCNotificationStatus,
          firstName: profile?.first_name ?? undefined,
          submissionId: input.submissionId,
          statusUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ''}/kyc/status`,
        });
      }

      // Audit log
      await auditLog({
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        action: AuditAction.KYC_APPROVED,
        entityType: EntityType.KYC,
        entityId: input.submissionId,
        oldValues: { status: submission.status },
        newValues: {
          status: 'approved',
          reviewer_id: ctx.user.id,
          expires_at: expiresAt.toISOString(),
        },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return {
        success: true,
        expiresAt: expiresAt.toISOString(),
      };
    }),

  /**
   * Reject a KYC submission.
   * Sets status to 'rejected' with reason. User can resubmit (KYC-11).
   * Sends rejection notification email with resubmit link.
   */
  rejectKYC: adminProcedure
    .input(RejectKYCSchema)
    .mutation(async ({ ctx, input }) => {
      // Fetch submission
      const { data: submission, error: fetchError } = await ctx.adminSupabase
        .from('kyc_submissions')
        .select('id, user_id, status')
        .eq('id', input.submissionId)
        .eq('tenant_id', ctx.tenantId)
        .single();

      if (fetchError || !submission) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Submission not found',
        });
      }

      if (submission.status !== 'under_review' && submission.status !== 'pending') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `Cannot reject submission with status: ${submission.status}`,
        });
      }

      // Update submission
      const { error: updateError } = await ctx.adminSupabase
        .from('kyc_submissions')
        .update({
          status: 'rejected',
          reviewer_id: ctx.user.id,
          reviewed_at: new Date().toISOString(),
          rejection_reason: input.reason,
        })
        .eq('id', input.submissionId);

      if (updateError) {
        console.error('[Admin] Failed to reject KYC:', updateError);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to reject submission',
        });
      }

      // Fetch user for notification
      const { data: userData } = await ctx.adminSupabase
        .from('users')
        .select('email, profile:profiles(first_name)')
        .eq('id', submission.user_id)
        .single();

      // Send notification email
      if (userData) {
        const profile = userData.profile && !Array.isArray(userData.profile) ? userData.profile : null;
        await sendKYCStatusEmail({
          to: { email: userData.email },
          status: 'rejected' as KYCNotificationStatus,
          firstName: profile?.first_name ?? undefined,
          reason: input.reason,
          submissionId: input.submissionId,
          resubmitUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ''}/kyc/upload`,
        });
      }

      // Audit log
      await auditLog({
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        action: AuditAction.KYC_REJECTED,
        entityType: EntityType.KYC,
        entityId: input.submissionId,
        oldValues: { status: submission.status },
        newValues: {
          status: 'rejected',
          reviewer_id: ctx.user.id,
          rejection_reason: input.reason,
        },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return { success: true };
    }),

  /**
   * Request additional information from user.
   * Keeps status as 'pending' but stores the request message.
   * Sends notification email with instructions.
   */
  requestMoreInfo: adminProcedure
    .input(RequestMoreInfoSchema)
    .mutation(async ({ ctx, input }) => {
      // Fetch submission
      const { data: submission, error: fetchError } = await ctx.adminSupabase
        .from('kyc_submissions')
        .select('id, user_id, status')
        .eq('id', input.submissionId)
        .eq('tenant_id', ctx.tenantId)
        .single();

      if (fetchError || !submission) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Submission not found',
        });
      }

      if (submission.status !== 'under_review' && submission.status !== 'pending') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: `Cannot request more info for submission with status: ${submission.status}`,
        });
      }

      // Update submission - set back to pending with the request message
      const { error: updateError } = await ctx.adminSupabase
        .from('kyc_submissions')
        .update({
          status: 'pending',
          rejection_reason: input.message, // Reuse rejection_reason for the request message
        })
        .eq('id', input.submissionId);

      if (updateError) {
        console.error('[Admin] Failed to request more info:', updateError);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to update submission',
        });
      }

      // Fetch user for notification
      const { data: userData } = await ctx.adminSupabase
        .from('users')
        .select('email, profile:profiles(first_name)')
        .eq('id', submission.user_id)
        .single();

      // Send notification email
      if (userData) {
        const profile = userData.profile && !Array.isArray(userData.profile) ? userData.profile : null;
        await sendKYCStatusEmail({
          to: { email: userData.email },
          status: 'more_info_requested' as KYCNotificationStatus,
          firstName: profile?.first_name ?? undefined,
          reason: input.message,
          submissionId: input.submissionId,
          resubmitUrl: `${process.env.NEXT_PUBLIC_APP_URL ?? ''}/kyc/upload`,
        });
      }

      // Audit log - use KYC_UNDER_REVIEW for state change
      await auditLog({
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        action: AuditAction.KYC_UNDER_REVIEW,
        entityType: EntityType.KYC,
        entityId: input.submissionId,
        oldValues: { status: submission.status },
        newValues: {
          status: 'pending',
          more_info_requested: input.message,
        },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return { success: true };
    }),

  // =========================================================================
  // STATISTICS
  // =========================================================================

  /**
   * Get KYC review statistics for the dashboard.
   */
  getKYCStats: adminProcedure.query(async ({ ctx }) => {
    // Get counts by status
    const { data: statusCounts, error } = await ctx.adminSupabase
      .from('kyc_submissions')
      .select('status')
      .eq('tenant_id', ctx.tenantId);

    if (error) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to fetch statistics',
      });
    }

    const counts = {
      pending: 0,
      under_review: 0,
      approved: 0,
      rejected: 0,
      expired: 0,
      total: statusCounts?.length ?? 0,
    };

    for (const row of statusCounts ?? []) {
      const status = row.status as keyof typeof counts;
      if (status in counts) {
        counts[status]++;
      }
    }

    // Get submissions needing attention (pending > 24 hours)
    const twentyFourHoursAgo = new Date();
    twentyFourHoursAgo.setHours(twentyFourHoursAgo.getHours() - 24);

    const { count: needsAttention } = await ctx.adminSupabase
      .from('kyc_submissions')
      .select('id', { count: 'exact', head: true })
      .eq('tenant_id', ctx.tenantId)
      .in('status', ['pending', 'under_review'])
      .lt('created_at', twentyFourHoursAgo.toISOString());

    return {
      ...counts,
      needsAttention: needsAttention ?? 0,
    };
  }),
});
