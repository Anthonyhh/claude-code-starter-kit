/**
 * Compliance tRPC router for sanctions and PEP screening.
 *
 * KYC-07/KYC-08: Provides procedures for compliance screening
 * as part of the KYC approval workflow.
 */

import { z } from 'zod';
import { TRPCError } from '@trpc/server';
import { router, adminProcedure, protectedProcedure } from '../trpc';
import { screenSanctions } from '@/lib/compliance/sanctions';
import { screenPEP } from '@/lib/compliance/pep';
import type {
  ComplianceScreeningResult,
  ScreeningInput,
  SanctionsResult,
  PEPResult,
} from '@/lib/compliance/screening-types';
import { auditLog, AuditAction, EntityType } from '@/lib/audit';

/**
 * Input schema for screening a user.
 */
const screenUserSchema = z.object({
  userId: z.string().uuid(),
  kycSubmissionId: z.string().uuid(),
});

/**
 * Input schema for manual screening input.
 */
const manualScreenSchema = z.object({
  fullName: z.string().min(1),
  firstName: z.string().optional(),
  lastName: z.string().optional(),
  dateOfBirth: z.string().optional(),
  nationality: z.string().length(2).optional(),
  countryOfResidence: z.string().length(2).optional(),
});

/**
 * Build a ScreeningInput object, only including optional properties when they have values.
 */
function buildScreeningInput(params: {
  fullName: string;
  firstName?: string | null | undefined;
  lastName?: string | null | undefined;
  dateOfBirth?: string | null | undefined;
  nationality?: string | null | undefined;
  countryOfResidence?: string | null | undefined;
}): ScreeningInput {
  const input: ScreeningInput = {
    fullName: params.fullName,
  };

  if (params.firstName) {
    input.firstName = params.firstName;
  }
  if (params.lastName) {
    input.lastName = params.lastName;
  }
  if (params.dateOfBirth) {
    input.dateOfBirth = params.dateOfBirth;
  }
  if (params.nationality) {
    input.nationality = params.nationality;
  }
  if (params.countryOfResidence) {
    input.countryOfResidence = params.countryOfResidence;
  }

  return input;
}

/**
 * Combine sanctions and PEP results into overall recommendation.
 */
function combineScreeningResults(
  userId: string,
  tenantId: string,
  sanctions: SanctionsResult,
  pep: PEPResult
): ComplianceScreeningResult {
  const completedAt = new Date().toISOString();

  // Determine overall recommendation
  let recommendation: 'approve' | 'review' | 'reject';
  let recommendationReason: string;
  let requiresManualReview = false;

  // Confirmed sanctions match = reject
  if (sanctions.status === 'confirmed_match') {
    recommendation = 'reject';
    recommendationReason = `Confirmed match on sanctions list(s): ${sanctions.matches.map((m) => m.source).join(', ')}`;
  }
  // Confirmed PEP match = review (not automatic reject)
  else if (pep.status === 'confirmed_match') {
    recommendation = 'review';
    recommendationReason = `Confirmed PEP match - enhanced due diligence required. Category: ${pep.pepCategory ?? 'unknown'}`;
    requiresManualReview = true;
  }
  // Potential matches = review
  else if (sanctions.status === 'potential_match' || pep.status === 'potential_match') {
    recommendation = 'review';
    recommendationReason = 'Potential matches found - manual verification required';
    requiresManualReview = true;
  }
  // Pending (API unavailable) = review
  else if (sanctions.status === 'pending' || pep.status === 'pending') {
    recommendation = 'review';
    recommendationReason = 'Automated screening unavailable - manual review required';
    requiresManualReview = true;
  }
  // Errors = review
  else if (sanctions.status === 'error' || pep.status === 'error') {
    recommendation = 'review';
    recommendationReason = `Screening error - manual review required. Sanctions: ${sanctions.errorMessage ?? 'OK'}, PEP: ${pep.errorMessage ?? 'OK'}`;
    requiresManualReview = true;
  }
  // All clear = approve
  else {
    recommendation = 'approve';
    recommendationReason = 'No matches found on sanctions or PEP databases';
  }

  return {
    userId,
    tenantId,
    sanctions,
    pep,
    recommendation,
    recommendationReason,
    requiresManualReview,
    completedAt,
  };
}

/**
 * Compliance router with screening procedures.
 */
export const complianceRouter = router({
  /**
   * Screen a user for KYC compliance.
   * Runs sanctions and PEP checks in parallel.
   * Admin only - called during KYC review workflow.
   */
  screenUser: adminProcedure.input(screenUserSchema).mutation(async ({ ctx, input }) => {
    const { userId, kycSubmissionId } = input;

    // Fetch user profile for screening
    const { data: profile, error: profileError } = await ctx.supabase
      .from('profiles')
      .select('first_name, last_name, date_of_birth, nationality, country')
      .eq('user_id', userId)
      .single();

    if (profileError || !profile) {
      throw new TRPCError({
        code: 'NOT_FOUND',
        message: 'User profile not found for screening',
      });
    }

    // Build screening input
    const firstName = profile.first_name ?? '';
    const lastName = profile.last_name ?? '';
    const fullName = `${firstName} ${lastName}`.trim();

    if (!fullName) {
      throw new TRPCError({
        code: 'BAD_REQUEST',
        message: 'User profile must have a name for screening',
      });
    }

    const screeningInput = buildScreeningInput({
      fullName,
      firstName: firstName || null,
      lastName: lastName || null,
      dateOfBirth: profile.date_of_birth,
      nationality: profile.nationality,
      countryOfResidence: profile.country,
    });

    // Run sanctions and PEP checks in parallel
    const [sanctionsResult, pepResult] = await Promise.all([screenSanctions(screeningInput), screenPEP(screeningInput)]);

    // Combine results
    const result = combineScreeningResults(userId, ctx.tenantId, sanctionsResult, pepResult);

    // Update KYC submission with screening results
    const sanctionsStatus =
      sanctionsResult.status === 'clear'
        ? 'passed'
        : sanctionsResult.status === 'confirmed_match'
          ? 'failed'
          : 'pending';

    const pepStatus =
      pepResult.status === 'clear'
        ? 'passed'
        : pepResult.status === 'confirmed_match'
          ? 'failed'
          : 'pending';

    await ctx.adminSupabase
      .from('kyc_submissions')
      .update({
        sanctions_check_status: sanctionsStatus,
        sanctions_check_date: new Date().toISOString(),
        pep_check_status: pepStatus,
        pep_check_date: new Date().toISOString(),
      })
      .eq('id', kycSubmissionId)
      .eq('tenant_id', ctx.tenantId);

    // Log screening action
    await auditLog({
      tenantId: ctx.tenantId,
      userId: ctx.user.id,
      action: AuditAction.SANCTIONS_CHECK_COMPLETED,
      entityType: EntityType.KYC,
      entityId: kycSubmissionId,
      oldValues: null,
      newValues: {
        screeningType: 'sanctions_pep',
        sanctionsStatus: sanctionsResult.status,
        pepStatus: pepResult.status,
        recommendation: result.recommendation,
        matchCount: sanctionsResult.matches.length + pepResult.matches.length,
      },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return result;
  }),

  /**
   * Manual screening check for ad-hoc verification.
   * Admin only - for screening before onboarding.
   */
  manualScreen: adminProcedure.input(manualScreenSchema).mutation(async ({ ctx, input }) => {
    const screeningInput = buildScreeningInput({
      fullName: input.fullName,
      firstName: input.firstName,
      lastName: input.lastName,
      dateOfBirth: input.dateOfBirth,
      nationality: input.nationality,
      countryOfResidence: input.countryOfResidence,
    });

    // Run sanctions and PEP checks in parallel
    const [sanctionsResult, pepResult] = await Promise.all([screenSanctions(screeningInput), screenPEP(screeningInput)]);

    // Combine results (no user ID for manual screen)
    const result = combineScreeningResults('manual-check', ctx.tenantId, sanctionsResult, pepResult);

    // Log manual screening
    await auditLog({
      tenantId: ctx.tenantId,
      userId: ctx.user.id,
      action: AuditAction.SANCTIONS_CHECK_COMPLETED,
      entityType: EntityType.USER,
      entityId: ctx.user.id,
      oldValues: null,
      newValues: {
        action: 'manual_compliance_screening',
        screenedName: input.fullName,
        recommendation: result.recommendation,
        matchCount: sanctionsResult.matches.length + pepResult.matches.length,
      },
      ipAddress: ctx.ipAddress,
      userAgent: ctx.userAgent,
    });

    return result;
  }),

  /**
   * Get screening status for a KYC submission.
   * Protected - user can see their own status, admin can see any.
   */
  getScreeningStatus: protectedProcedure
    .input(z.object({ kycSubmissionId: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      // Query KYC submission
      const query = ctx.supabase
        .from('kyc_submissions')
        .select('id, user_id, sanctions_check_status, sanctions_check_date, pep_check_status, pep_check_date, status')
        .eq('id', input.kycSubmissionId)
        .eq('tenant_id', ctx.tenantId);

      // Non-admins can only see their own
      if (ctx.user.role !== 'admin') {
        query.eq('user_id', ctx.user.id);
      }

      const { data: submission, error } = await query.single();

      if (error || !submission) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'KYC submission not found',
        });
      }

      return {
        kycSubmissionId: submission.id,
        userId: submission.user_id,
        overallStatus: submission.status,
        sanctions: {
          status: submission.sanctions_check_status,
          checkedAt: submission.sanctions_check_date,
        },
        pep: {
          status: submission.pep_check_status,
          checkedAt: submission.pep_check_date,
        },
      };
    }),

  /**
   * Batch screen multiple users.
   * Admin only - for bulk KYC processing.
   */
  batchScreen: adminProcedure
    .input(
      z.object({
        kycSubmissionIds: z.array(z.string().uuid()).min(1).max(50),
      })
    )
    .mutation(async ({ ctx, input }) => {
      const results: ComplianceScreeningResult[] = [];
      const errors: { kycSubmissionId: string; error: string }[] = [];

      // Process in sequence to avoid rate limiting
      for (const kycSubmissionId of input.kycSubmissionIds) {
        try {
          // Fetch KYC submission
          const { data: submission, error: submissionError } = await ctx.supabase
            .from('kyc_submissions')
            .select('id, user_id')
            .eq('id', kycSubmissionId)
            .eq('tenant_id', ctx.tenantId)
            .single();

          if (submissionError || !submission) {
            errors.push({
              kycSubmissionId,
              error: 'KYC submission not found',
            });
            continue;
          }

          // Fetch user profile
          const { data: profile, error: profileError } = await ctx.supabase
            .from('profiles')
            .select('first_name, last_name, date_of_birth, nationality, country')
            .eq('user_id', submission.user_id)
            .single();

          if (profileError || !profile) {
            errors.push({
              kycSubmissionId,
              error: 'User profile not found',
            });
            continue;
          }

          // Build screening input
          const firstName = profile.first_name ?? '';
          const lastName = profile.last_name ?? '';
          const fullName = `${firstName} ${lastName}`.trim();

          if (!fullName) {
            errors.push({
              kycSubmissionId,
              error: 'User profile must have a name',
            });
            continue;
          }

          const screeningInput = buildScreeningInput({
            fullName,
            firstName: firstName || null,
            lastName: lastName || null,
            dateOfBirth: profile.date_of_birth,
            nationality: profile.nationality,
            countryOfResidence: profile.country,
          });

          // Run screening
          const [sanctionsResult, pepResult] = await Promise.all([
            screenSanctions(screeningInput),
            screenPEP(screeningInput),
          ]);

          const result = combineScreeningResults(submission.user_id, ctx.tenantId, sanctionsResult, pepResult);
          results.push(result);

          // Update KYC submission
          const sanctionsStatus =
            sanctionsResult.status === 'clear'
              ? 'passed'
              : sanctionsResult.status === 'confirmed_match'
                ? 'failed'
                : 'pending';

          const pepStatus =
            pepResult.status === 'clear'
              ? 'passed'
              : pepResult.status === 'confirmed_match'
                ? 'failed'
                : 'pending';

          await ctx.adminSupabase
            .from('kyc_submissions')
            .update({
              sanctions_check_status: sanctionsStatus,
              sanctions_check_date: new Date().toISOString(),
              pep_check_status: pepStatus,
              pep_check_date: new Date().toISOString(),
            })
            .eq('id', kycSubmissionId);

          // Small delay to avoid rate limiting
          await new Promise((resolve) => setTimeout(resolve, 100));
        } catch (error) {
          errors.push({
            kycSubmissionId,
            error: error instanceof Error ? error.message : 'Unknown error',
          });
        }
      }

      // Log batch screening
      await auditLog({
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        action: AuditAction.SANCTIONS_CHECK_COMPLETED,
        entityType: EntityType.TENANT,
        entityId: ctx.tenantId,
        oldValues: null,
        newValues: {
          action: 'batch_compliance_screening',
          totalProcessed: input.kycSubmissionIds.length,
          successCount: results.length,
          errorCount: errors.length,
        },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return {
        results,
        errors,
        summary: {
          total: input.kycSubmissionIds.length,
          screened: results.length,
          failed: errors.length,
          approved: results.filter((r) => r.recommendation === 'approve').length,
          review: results.filter((r) => r.recommendation === 'review').length,
          rejected: results.filter((r) => r.recommendation === 'reject').length,
        },
      };
    }),
});
