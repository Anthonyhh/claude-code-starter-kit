/**
 * KYC tRPC router for document uploads and submission.
 *
 * Handles:
 * - Document upload with presigned URLs
 * - Quality validation feedback
 * - KYC submission and status tracking
 *
 * Meets KYC-01 through KYC-03 requirements.
 */

import { z } from 'zod';
import { router, protectedProcedure, adminProcedure } from '../trpc';
import { TRPCError } from '@trpc/server';
import {
  InitiateUploadSchema,
  CompleteUploadSchema,
  ProofOfAddressUploadSchema,
  SubmitKYCSchema,
  DetailedAttestationSchema,
  type KYCSubmissionSummary,
  type KYCStatus,
} from '@/lib/kyc/types';
import {
  validateAttestation,
  REQUIRED_ACKNOWLEDGMENTS,
  type AttestationSubmission,
} from '@/lib/kyc/attestation';
import {
  checkKYCExpiry,
  hasValidKYC,
  type KYCExpiryStatus,
} from '@/lib/kyc/expiry';
import { auditLog, AuditAction, EntityType } from '@/lib/audit';

/**
 * Map Prisma document type to storage-friendly format.
 */
function mapDocumentTypeToStorage(type: string): string {
  return type; // Already lowercase with underscore
}

/**
 * KYC router with upload and submission procedures.
 */
export const kycRouter = router({
  // =========================================================================
  // DOCUMENT UPLOAD FLOW
  // =========================================================================

  /**
   * Get or create current KYC submission.
   * Returns existing pending/rejected submission or creates new one.
   */
  getCurrentSubmission: protectedProcedure.query(async ({ ctx }) => {
    // Get existing submission (not approved/expired)
    const { data: existing } = await ctx.adminSupabase
      .from('kyc_submissions')
      .select('*')
      .eq('user_id', ctx.user.id)
      .eq('tenant_id', ctx.tenantId)
      .in('status', ['pending', 'under_review', 'rejected'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (existing) {
      return {
        id: existing.id,
        status: existing.status as KYCStatus,
        documentType: existing.document_type,
        hasIdentityDocument: !!existing.document_url,
        hasProofOfAddress: !!existing.proof_of_address_url,
        documentQualityScore: existing.document_quality_score,
        proofOfAddressQuality: existing.proof_of_address_quality,
        accreditedInvestorAttestation: existing.accredited_investor_attestation,
        rejectionReason: existing.rejection_reason,
        createdAt: new Date(existing.created_at),
        updatedAt: new Date(existing.updated_at),
        expiresAt: existing.expires_at ? new Date(existing.expires_at) : null,
      } satisfies KYCSubmissionSummary;
    }

    // No existing submission
    return null;
  }),

  /**
   * Step 1: Initiate identity document upload.
   * Returns presigned upload URL and storage path.
   */
  initiateIdentityUpload: protectedProcedure
    .input(InitiateUploadSchema)
    .mutation(async ({ ctx, input }) => {
      // Validate file size
      if (input.fileSize > 10 * 1024 * 1024) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'File too large. Maximum size is 10MB.',
        });
      }

      // Get or create KYC submission
      let submissionId: string;

      const { data: existing } = await ctx.adminSupabase
        .from('kyc_submissions')
        .select('id')
        .eq('user_id', ctx.user.id)
        .eq('tenant_id', ctx.tenantId)
        .in('status', ['pending', 'rejected'])
        .maybeSingle();

      if (existing) {
        submissionId = existing.id;
        // Update document type if changing
        await ctx.adminSupabase
          .from('kyc_submissions')
          .update({
            document_type: input.documentType,
            status: 'pending', // Reset status if was rejected
          })
          .eq('id', existing.id);
      } else {
        // Create new submission
        const { data: newSubmission, error } = await ctx.adminSupabase
          .from('kyc_submissions')
          .insert({
            user_id: ctx.user.id,
            tenant_id: ctx.tenantId,
            document_type: input.documentType,
            status: 'pending',
          })
          .select('id')
          .single();

        if (error || !newSubmission) {
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Failed to create KYC submission',
          });
        }
        submissionId = newSubmission.id;
      }

      // Generate storage path
      const timestamp = Date.now();
      const storagePath = `${ctx.user.id}/${mapDocumentTypeToStorage(input.documentType)}_${timestamp}.${input.extension}`;

      // Create presigned upload URL
      const { data: uploadData, error: uploadError } = await ctx.supabase.storage
        .from('kyc-documents')
        .createSignedUploadUrl(storagePath);

      if (uploadError || !uploadData) {
        console.error('[KYC] Upload URL creation failed:', uploadError);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to prepare upload. Please try again.',
        });
      }

      return {
        uploadUrl: uploadData.signedUrl,
        storagePath,
        submissionId,
        token: uploadData.token,
      };
    }),

  /**
   * Step 2: Complete identity document upload.
   * Records the storage path and quality score.
   */
  completeIdentityUpload: protectedProcedure
    .input(CompleteUploadSchema)
    .mutation(async ({ ctx, input }) => {
      // Get current submission
      const { data: submission, error: fetchError } = await ctx.adminSupabase
        .from('kyc_submissions')
        .select('id, status')
        .eq('user_id', ctx.user.id)
        .eq('tenant_id', ctx.tenantId)
        .in('status', ['pending', 'rejected'])
        .maybeSingle();

      if (fetchError || !submission) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'No pending KYC submission found',
        });
      }

      // Update submission with document info
      const { error: updateError } = await ctx.adminSupabase
        .from('kyc_submissions')
        .update({
          document_url: input.storagePath,
          document_type: input.documentType,
          document_quality_score: input.qualityScore,
          status: 'pending',
        })
        .eq('id', submission.id);

      if (updateError) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to save document upload',
        });
      }

      // Audit log
      await auditLog({
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        action: AuditAction.KYC_SUBMITTED,
        entityType: EntityType.KYC,
        entityId: submission.id,
        oldValues: null,
        newValues: {
          document_type: input.documentType,
          quality_score: input.qualityScore,
          step: 'identity_document',
        },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return {
        success: true,
        submissionId: submission.id,
        nextStep: 'proof_of_address',
      };
    }),

  /**
   * Initiate proof of address upload.
   */
  initiateProofOfAddressUpload: protectedProcedure
    .input(z.object({
      extension: z.enum(['jpg', 'jpeg', 'png', 'webp', 'pdf']),
      fileSize: z.number().min(1).max(10 * 1024 * 1024),
    }))
    .mutation(async ({ ctx, input }) => {
      // Verify identity document is already uploaded
      const { data: submission } = await ctx.adminSupabase
        .from('kyc_submissions')
        .select('id, document_url')
        .eq('user_id', ctx.user.id)
        .eq('tenant_id', ctx.tenantId)
        .in('status', ['pending', 'rejected'])
        .maybeSingle();

      if (!submission || !submission.document_url) {
        throw new TRPCError({
          code: 'PRECONDITION_FAILED',
          message: 'Please upload identity document first',
        });
      }

      // Generate storage path
      const timestamp = Date.now();
      const storagePath = `${ctx.user.id}/proof_of_address_${timestamp}.${input.extension}`;

      // Create presigned upload URL
      const { data: uploadData, error: uploadError } = await ctx.supabase.storage
        .from('kyc-documents')
        .createSignedUploadUrl(storagePath);

      if (uploadError || !uploadData) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to prepare upload',
        });
      }

      return {
        uploadUrl: uploadData.signedUrl,
        storagePath,
        submissionId: submission.id,
        token: uploadData.token,
      };
    }),

  /**
   * Complete proof of address upload.
   */
  completeProofOfAddressUpload: protectedProcedure
    .input(ProofOfAddressUploadSchema)
    .mutation(async ({ ctx, input }) => {
      const { data: submission } = await ctx.adminSupabase
        .from('kyc_submissions')
        .select('id, document_url')
        .eq('user_id', ctx.user.id)
        .eq('tenant_id', ctx.tenantId)
        .in('status', ['pending', 'rejected'])
        .maybeSingle();

      if (!submission || !submission.document_url) {
        throw new TRPCError({
          code: 'PRECONDITION_FAILED',
          message: 'Please upload identity document first',
        });
      }

      // Update submission with proof of address
      const { error: updateError } = await ctx.adminSupabase
        .from('kyc_submissions')
        .update({
          proof_of_address_url: input.storagePath,
          proof_of_address_quality: input.qualityScore,
        })
        .eq('id', submission.id);

      if (updateError) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to save proof of address',
        });
      }

      await auditLog({
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        action: AuditAction.KYC_SUBMITTED,
        entityType: EntityType.KYC,
        entityId: submission.id,
        oldValues: null,
        newValues: {
          proof_type: input.proofType,
          quality_score: input.qualityScore,
          step: 'proof_of_address',
        },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return {
        success: true,
        nextStep: 'review',
      };
    }),

  // =========================================================================
  // KYC SUBMISSION
  // =========================================================================

  /**
   * Submit KYC for review.
   * Requires both documents and attestation.
   */
  submit: protectedProcedure
    .input(SubmitKYCSchema)
    .mutation(async ({ ctx, input }) => {
      const { data: submission } = await ctx.adminSupabase
        .from('kyc_submissions')
        .select('id, document_url, proof_of_address_url, status')
        .eq('user_id', ctx.user.id)
        .eq('tenant_id', ctx.tenantId)
        .in('status', ['pending', 'rejected'])
        .maybeSingle();

      if (!submission) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'No KYC submission found',
        });
      }

      if (!submission.document_url) {
        throw new TRPCError({
          code: 'PRECONDITION_FAILED',
          message: 'Please upload identity document',
        });
      }

      if (!submission.proof_of_address_url) {
        throw new TRPCError({
          code: 'PRECONDITION_FAILED',
          message: 'Please upload proof of address',
        });
      }

      if (!input.accreditedInvestorAttestation) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Accredited investor attestation is required',
        });
      }

      // Submit for review
      const { error: updateError } = await ctx.adminSupabase
        .from('kyc_submissions')
        .update({
          status: 'under_review',
          accredited_investor_attestation: true,
        })
        .eq('id', submission.id);

      if (updateError) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to submit KYC',
        });
      }

      await auditLog({
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        action: AuditAction.KYC_UNDER_REVIEW,
        entityType: EntityType.KYC,
        entityId: submission.id,
        oldValues: { status: submission.status },
        newValues: { status: 'under_review', attestation: true },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return {
        success: true,
        status: 'under_review' as KYCStatus,
      };
    }),

  // =========================================================================
  // KYC STATUS
  // =========================================================================

  /**
   * Get KYC submission history.
   */
  getHistory: protectedProcedure.query(async ({ ctx }) => {
    const { data: submissions, error } = await ctx.adminSupabase
      .from('kyc_submissions')
      .select('*')
      .eq('user_id', ctx.user.id)
      .eq('tenant_id', ctx.tenantId)
      .order('created_at', { ascending: false });

    if (error) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to fetch KYC history',
      });
    }

    return submissions.map((s) => ({
      id: s.id,
      status: s.status as KYCStatus,
      documentType: s.document_type,
      hasIdentityDocument: !!s.document_url,
      hasProofOfAddress: !!s.proof_of_address_url,
      documentQualityScore: s.document_quality_score,
      proofOfAddressQuality: s.proof_of_address_quality,
      accreditedInvestorAttestation: s.accredited_investor_attestation,
      rejectionReason: s.rejection_reason,
      createdAt: new Date(s.created_at),
      updatedAt: new Date(s.updated_at),
      expiresAt: s.expires_at ? new Date(s.expires_at) : null,
    })) satisfies KYCSubmissionSummary[];
  }),

  /**
   * Get approved KYC for current user.
   */
  getApproved: protectedProcedure.query(async ({ ctx }) => {
    const { data: submission } = await ctx.adminSupabase
      .from('kyc_submissions')
      .select('*')
      .eq('user_id', ctx.user.id)
      .eq('tenant_id', ctx.tenantId)
      .eq('status', 'approved')
      .gte('expires_at', new Date().toISOString())
      .maybeSingle();

    if (!submission) {
      return null;
    }

    return {
      id: submission.id,
      status: 'approved' as KYCStatus,
      documentType: submission.document_type,
      expiresAt: new Date(submission.expires_at!),
      approvedAt: submission.reviewed_at ? new Date(submission.reviewed_at) : null,
    };
  }),

  // =========================================================================
  // KYC EXPIRY PROCEDURES (KYC-10)
  // =========================================================================

  /**
   * Get KYC expiry status for current user.
   * Call this on login or when checking investment eligibility.
   */
  getExpiryStatus: protectedProcedure.query(async ({ ctx }) => {
    const status = await checkKYCExpiry(ctx.user.id, ctx.tenantId);
    return status as KYCExpiryStatus | null;
  }),

  /**
   * Check if user has valid (non-expired) KYC.
   * Quick check for investment eligibility.
   */
  hasValidKYC: protectedProcedure.query(async ({ ctx }) => {
    return hasValidKYC(ctx.user.id, ctx.tenantId);
  }),

  /**
   * Request KYC re-verification (for expiring/expired KYC).
   * Redirects user to start a new KYC submission.
   */
  requestReverification: protectedProcedure.mutation(async ({ ctx }) => {
    // Get current approved/expired submission
    const { data: existing } = await ctx.adminSupabase
      .from('kyc_submissions')
      .select('id, status, expires_at')
      .eq('user_id', ctx.user.id)
      .eq('tenant_id', ctx.tenantId)
      .in('status', ['approved', 'expired'])
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    // Check if there's already a pending re-verification
    const { data: pending } = await ctx.adminSupabase
      .from('kyc_submissions')
      .select('id')
      .eq('user_id', ctx.user.id)
      .eq('tenant_id', ctx.tenantId)
      .in('status', ['pending', 'under_review'])
      .maybeSingle();

    if (pending) {
      // Already has a pending submission
      return {
        success: true,
        submissionId: pending.id,
        message: 'You already have a pending KYC verification',
      };
    }

    // Create new submission for re-verification
    const { data: newSubmission, error } = await ctx.adminSupabase
      .from('kyc_submissions')
      .insert({
        user_id: ctx.user.id,
        tenant_id: ctx.tenantId,
        document_type: 'passport', // Will be updated during upload
        status: 'pending',
      })
      .select('id')
      .single();

    if (error || !newSubmission) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to create re-verification request',
      });
    }

    // Audit log
    await auditLog({
      tenantId: ctx.tenantId,
      userId: ctx.user.id,
      action: AuditAction.KYC_SUBMITTED,
      entityType: EntityType.KYC,
      entityId: newSubmission.id,
      oldValues: existing ? { previous_submission_id: existing.id, previous_status: existing.status } : null,
      newValues: { status: 'pending', reason: 'reverification' },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return {
      success: true,
      submissionId: newSubmission.id,
      message: 'Re-verification request created. Please upload your documents.',
    };
  }),

  // =========================================================================
  // ATTESTATION PROCEDURES (KYC-09)
  // =========================================================================

  /**
   * Get attestation requirements and current status.
   */
  getAttestationRequirements: protectedProcedure.query(async ({ ctx }) => {
    // Check if user has an active attestation
    const { data: submission } = await ctx.adminSupabase
      .from('kyc_submissions')
      .select('id, attestation_criteria, attestation_signature, attestation_signed_at, status')
      .eq('user_id', ctx.user.id)
      .eq('tenant_id', ctx.tenantId)
      .in('status', ['pending', 'under_review', 'approved'])
      .not('attestation_signed_at', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    return {
      hasExistingAttestation: !!submission?.attestation_signed_at,
      existingCriteria: submission?.attestation_criteria as string | null,
      requirements: REQUIRED_ACKNOWLEDGMENTS.map((a) => ({
        id: a.id,
        text: a.text,
      })),
    };
  }),

  /**
   * Submit detailed accredited investor attestation.
   * This is the full attestation with criteria selection, acknowledgments, and signature.
   */
  submitAttestation: protectedProcedure
    .input(DetailedAttestationSchema)
    .mutation(async ({ ctx, input }) => {
      // Build attestation submission for validation
      const attestation: AttestationSubmission = {
        criteria: input.criteria,
        criteriaDetails: input.criteriaDetails,
        acknowledgments: input.acknowledgments,
        signature: input.signature,
        signedAt: input.signedAt,
      };

      // Validate attestation
      const validation = validateAttestation(attestation);
      if (!validation.valid) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: validation.errors.join('. '),
        });
      }

      // Get or create KYC submission
      const { data: existing } = await ctx.adminSupabase
        .from('kyc_submissions')
        .select('id, status')
        .eq('user_id', ctx.user.id)
        .eq('tenant_id', ctx.tenantId)
        .in('status', ['pending', 'rejected'])
        .maybeSingle();

      let submissionId: string;

      if (existing) {
        submissionId = existing.id;

        // Update existing submission with attestation
        const { error } = await ctx.adminSupabase
          .from('kyc_submissions')
          .update({
            accredited_investor_attestation: true,
            attestation_criteria: input.criteria,
            attestation_details: input.criteriaDetails,
            attestation_signature: input.signature,
            attestation_signed_at: input.signedAt,
            attestation_ip_address: ctx.ipAddress,
            attestation_user_agent: ctx.userAgent,
          })
          .eq('id', existing.id);

        if (error) {
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Failed to save attestation',
          });
        }
      } else {
        // Create new submission with attestation
        const { data: newSubmission, error } = await ctx.adminSupabase
          .from('kyc_submissions')
          .insert({
            user_id: ctx.user.id,
            tenant_id: ctx.tenantId,
            document_type: 'passport', // Default, will be updated during document upload
            status: 'pending',
            accredited_investor_attestation: true,
            attestation_criteria: input.criteria,
            attestation_details: input.criteriaDetails,
            attestation_signature: input.signature,
            attestation_signed_at: input.signedAt,
            attestation_ip_address: ctx.ipAddress,
            attestation_user_agent: ctx.userAgent,
          })
          .select('id')
          .single();

        if (error || !newSubmission) {
          throw new TRPCError({
            code: 'INTERNAL_SERVER_ERROR',
            message: 'Failed to create KYC submission',
          });
        }

        submissionId = newSubmission.id;
      }

      // Audit log
      await auditLog({
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        action: AuditAction.KYC_SUBMITTED,
        entityType: EntityType.KYC,
        entityId: submissionId,
        oldValues: null,
        newValues: {
          attestation_criteria: input.criteria,
          acknowledgments_count: input.acknowledgments.length,
          signed_at: input.signedAt,
          step: 'attestation',
        },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return {
        success: true,
        submissionId,
        nextStep: 'identity_document',
      };
    }),

  /**
   * Get current attestation details for display.
   */
  getAttestation: protectedProcedure.query(async ({ ctx }) => {
    const { data: submission } = await ctx.adminSupabase
      .from('kyc_submissions')
      .select(
        'id, attestation_criteria, attestation_details, attestation_signature, attestation_signed_at, status'
      )
      .eq('user_id', ctx.user.id)
      .eq('tenant_id', ctx.tenantId)
      .not('attestation_signed_at', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!submission) {
      return null;
    }

    return {
      id: submission.id,
      criteria: submission.attestation_criteria as string,
      criteriaDetails: submission.attestation_details as Record<string, unknown>,
      signature: submission.attestation_signature as string,
      signedAt: new Date(submission.attestation_signed_at!),
      status: submission.status as KYCStatus,
    };
  }),

  // =========================================================================
  // ADMIN PROCEDURES
  // =========================================================================

  /**
   * Get pending KYC submissions for review (admin only).
   */
  getPendingReviews: adminProcedure.query(async ({ ctx }) => {
    const { data: submissions, error } = await ctx.adminSupabase
      .from('kyc_submissions')
      .select(`
        *,
        user:users!kyc_submissions_user_id_fkey (
          id,
          email,
          profile:profiles (
            first_name,
            last_name
          )
        )
      `)
      .eq('tenant_id', ctx.tenantId)
      .eq('status', 'under_review')
      .order('created_at', { ascending: true });

    if (error) {
      throw new TRPCError({
        code: 'INTERNAL_SERVER_ERROR',
        message: 'Failed to fetch pending reviews',
      });
    }

    return submissions;
  }),

  /**
   * Approve KYC submission (admin only).
   */
  approve: adminProcedure
    .input(z.object({ submissionId: z.string().uuid() }))
    .mutation(async ({ ctx, input }) => {
      const { data: submission } = await ctx.adminSupabase
        .from('kyc_submissions')
        .select('id, user_id, status')
        .eq('id', input.submissionId)
        .eq('tenant_id', ctx.tenantId)
        .single();

      if (!submission) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Submission not found',
        });
      }

      if (submission.status !== 'under_review') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Submission is not under review',
        });
      }

      // Approve with 12-month expiry (Saudi CMA compliance)
      const expiresAt = new Date();
      expiresAt.setMonth(expiresAt.getMonth() + 12);

      const { error: updateError } = await ctx.adminSupabase
        .from('kyc_submissions')
        .update({
          status: 'approved',
          reviewer_id: ctx.user.id,
          reviewed_at: new Date().toISOString(),
          expires_at: expiresAt.toISOString(),
        })
        .eq('id', input.submissionId);

      if (updateError) {
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to approve submission',
        });
      }

      await auditLog({
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        action: AuditAction.KYC_APPROVED,
        entityType: EntityType.KYC,
        entityId: input.submissionId,
        oldValues: { status: 'under_review' },
        newValues: { status: 'approved', reviewer_id: ctx.user.id },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return { success: true };
    }),

  /**
   * Reject KYC submission (admin only).
   */
  reject: adminProcedure
    .input(z.object({
      submissionId: z.string().uuid(),
      reason: z.string().min(1, 'Rejection reason is required'),
    }))
    .mutation(async ({ ctx, input }) => {
      const { data: submission } = await ctx.adminSupabase
        .from('kyc_submissions')
        .select('id, user_id, status')
        .eq('id', input.submissionId)
        .eq('tenant_id', ctx.tenantId)
        .single();

      if (!submission) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Submission not found',
        });
      }

      if (submission.status !== 'under_review') {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Submission is not under review',
        });
      }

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
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to reject submission',
        });
      }

      await auditLog({
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        action: AuditAction.KYC_REJECTED,
        entityType: EntityType.KYC,
        entityId: input.submissionId,
        oldValues: { status: 'under_review' },
        newValues: { status: 'rejected', reason: input.reason },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return { success: true };
    }),
});
