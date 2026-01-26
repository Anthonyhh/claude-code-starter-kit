/**
 * KYC expiry management utilities for KYC-10 requirement.
 *
 * Implements:
 * - 12-month KYC approval expiry (Saudi CMA compliance)
 * - 30-day warning notifications before expiry
 * - Automatic expiration of past-due KYC
 * - Re-verification workflow for expired KYC
 *
 * The expiry checking is designed to be called:
 * - On user login (to show warnings)
 * - By a daily cron job (to send email notifications)
 */

import { createAdminClient } from '@/lib/supabase/server';
import { auditLog, AuditAction, EntityType } from '@/lib/audit';

// ============================================================================
// CONSTANTS
// ============================================================================

/**
 * KYC validity period in months (Saudi CMA requirement).
 */
export const KYC_VALIDITY_MONTHS = 12;

/**
 * Days before expiry to send first warning.
 */
export const EXPIRY_WARNING_DAYS = 30;

/**
 * Days between warning emails.
 */
export const WARNING_INTERVAL_DAYS = 7;

/**
 * Maximum number of warning emails to send.
 */
export const MAX_WARNINGS = 4; // 30, 23, 16, 9 days before expiry

// ============================================================================
// TYPES
// ============================================================================

/**
 * KYC expiry status for a user.
 */
export interface KYCExpiryStatus {
  /** User ID */
  userId: string;
  /** KYC submission ID */
  submissionId: string;
  /** Current KYC status */
  status: 'approved' | 'expired' | 'warning';
  /** Expiry date */
  expiresAt: Date;
  /** Days until expiry (negative if expired) */
  daysUntilExpiry: number;
  /** Whether user can invest (approved and not expired) */
  canInvest: boolean;
  /** Warning message to display if any */
  warningMessage: string | null;
  /** Whether re-verification is required */
  requiresReverification: boolean;
}

/**
 * Result of expiry check batch operation.
 */
export interface ExpiryCheckResult {
  /** Total KYC submissions checked */
  totalChecked: number;
  /** Number of KYCs expired */
  expiredCount: number;
  /** Number of warning emails sent */
  warningsSent: number;
  /** Users who need notification */
  usersToNotify: Array<{
    userId: string;
    email: string;
    daysUntilExpiry: number;
    submissionId: string;
  }>;
  /** Users whose KYC expired */
  expiredUsers: Array<{
    userId: string;
    email: string;
    submissionId: string;
  }>;
}

// ============================================================================
// VALIDATION FUNCTIONS
// ============================================================================

/**
 * Check if a KYC submission is still valid (not expired).
 *
 * @param expiresAt - Expiry date of the KYC submission
 * @returns Whether the KYC is still valid
 */
export function isKYCValid(expiresAt: Date | null): boolean {
  if (!expiresAt) return false;
  return new Date() < new Date(expiresAt);
}

/**
 * Calculate days until KYC expiry.
 * Returns negative number if already expired.
 *
 * @param expiresAt - Expiry date of the KYC submission
 * @returns Days until expiry (negative if expired)
 */
export function daysUntilExpiry(expiresAt: Date | null): number {
  if (!expiresAt) return -Infinity;

  const now = new Date();
  const expiry = new Date(expiresAt);
  const diffMs = expiry.getTime() - now.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Check if KYC is within warning period (30 days before expiry).
 *
 * @param expiresAt - Expiry date of the KYC submission
 * @returns Whether the KYC is within warning period
 */
export function isInWarningPeriod(expiresAt: Date | null): boolean {
  if (!expiresAt) return false;
  const days = daysUntilExpiry(expiresAt);
  return days >= 0 && days <= EXPIRY_WARNING_DAYS;
}

/**
 * Calculate the expiry date for a newly approved KYC.
 *
 * @param approvalDate - Date of approval (defaults to now)
 * @returns Expiry date (12 months from approval)
 */
export function calculateExpiryDate(approvalDate: Date = new Date()): Date {
  const expiry = new Date(approvalDate);
  expiry.setMonth(expiry.getMonth() + KYC_VALIDITY_MONTHS);
  return expiry;
}

// ============================================================================
// USER-FACING FUNCTIONS
// ============================================================================

/**
 * Get KYC expiry status for a specific user.
 * Call this on login or when checking investment eligibility.
 *
 * @param userId - User ID to check
 * @param tenantId - Tenant ID
 * @returns KYC expiry status or null if no approved KYC found
 */
export async function checkKYCExpiry(
  userId: string,
  tenantId: string
): Promise<KYCExpiryStatus | null> {
  const supabase = createAdminClient();

  // Get the most recent approved KYC (or recently expired one)
  const { data: submission, error } = await supabase
    .from('kyc_submissions')
    .select('id, status, expires_at, reviewed_at')
    .eq('user_id', userId)
    .eq('tenant_id', tenantId)
    .in('status', ['approved', 'expired'])
    .order('reviewed_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !submission) {
    return null;
  }

  const expiresAt = submission.expires_at ? new Date(submission.expires_at) : null;
  const days = daysUntilExpiry(expiresAt);
  const isValid = isKYCValid(expiresAt);
  const inWarning = isInWarningPeriod(expiresAt);

  // Determine status
  let status: KYCExpiryStatus['status'];
  if (!isValid) {
    status = 'expired';
  } else if (inWarning) {
    status = 'warning';
  } else {
    status = 'approved';
  }

  // Build warning message
  let warningMessage: string | null = null;
  if (status === 'expired') {
    warningMessage = 'Your KYC verification has expired. Please complete re-verification to continue investing.';
  } else if (status === 'warning') {
    if (days === 0) {
      warningMessage = 'Your KYC verification expires today. Please re-verify to continue investing.';
    } else if (days === 1) {
      warningMessage = 'Your KYC verification expires tomorrow. Please re-verify to continue investing.';
    } else {
      warningMessage = `Your KYC verification expires in ${days} days. Please re-verify before it expires.`;
    }
  }

  return {
    userId,
    submissionId: submission.id,
    status,
    expiresAt: expiresAt!,
    daysUntilExpiry: days,
    canInvest: isValid,
    warningMessage,
    requiresReverification: !isValid,
  };
}

/**
 * Get simple validity check for investment eligibility.
 * Use this for quick checks before allowing investment actions.
 *
 * @param userId - User ID to check
 * @param tenantId - Tenant ID
 * @returns Whether user has valid (non-expired) KYC approval
 */
export async function hasValidKYC(userId: string, tenantId: string): Promise<boolean> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('kyc_submissions')
    .select('expires_at')
    .eq('user_id', userId)
    .eq('tenant_id', tenantId)
    .eq('status', 'approved')
    .gte('expires_at', new Date().toISOString())
    .limit(1)
    .maybeSingle();

  return !error && !!data;
}

// ============================================================================
// BATCH OPERATIONS (for cron job)
// ============================================================================

/**
 * Process all KYC submissions that need action (warnings or expiration).
 * Called by daily cron job.
 *
 * @returns Results of the batch operation
 */
export async function processKYCExpirations(): Promise<ExpiryCheckResult> {
  const supabase = createAdminClient();
  const now = new Date();
  const warningThreshold = new Date();
  warningThreshold.setDate(warningThreshold.getDate() + EXPIRY_WARNING_DAYS);

  const result: ExpiryCheckResult = {
    totalChecked: 0,
    expiredCount: 0,
    warningsSent: 0,
    usersToNotify: [],
    expiredUsers: [],
  };

  // 1. Find and expire past-due KYC submissions
  const { data: expiredSubmissions, error: expiredError } = await supabase
    .from('kyc_submissions')
    .select(`
      id,
      user_id,
      tenant_id,
      expires_at,
      user:users!kyc_submissions_user_id_fkey (
        email
      )
    `)
    .eq('status', 'approved')
    .lt('expires_at', now.toISOString());

  if (expiredError) {
    console.error('[KYC Expiry] Error fetching expired submissions:', expiredError);
  } else if (expiredSubmissions && expiredSubmissions.length > 0) {
    // Update status to expired
    const expiredIds = expiredSubmissions.map((s) => s.id);
    const { error: updateError } = await supabase
      .from('kyc_submissions')
      .update({ status: 'expired' })
      .in('id', expiredIds);

    if (updateError) {
      console.error('[KYC Expiry] Error updating expired status:', updateError);
    } else {
      result.expiredCount = expiredSubmissions.length;

      // Log audit entries and collect users to notify
      for (const submission of expiredSubmissions) {
        await auditLog({
          tenantId: submission.tenant_id,
          userId: submission.user_id,
          action: AuditAction.KYC_EXPIRED,
          entityType: EntityType.KYC,
          entityId: submission.id,
          oldValues: { status: 'approved' },
          newValues: { status: 'expired', expired_at: now.toISOString() },
          ipAddress: null,
          userAgent: 'system/kyc-expiry-cron',
        });

        const userEmail = (submission.user as { email?: string } | null)?.email;
        if (userEmail) {
          result.expiredUsers.push({
            userId: submission.user_id,
            email: userEmail,
            submissionId: submission.id,
          });
        }
      }
    }
  }

  // 2. Find KYC submissions needing warning
  const { data: warningSubmissions, error: warningError } = await supabase
    .from('kyc_submissions')
    .select(`
      id,
      user_id,
      tenant_id,
      expires_at,
      expiry_warnings_sent,
      last_expiry_warned_at,
      user:users!kyc_submissions_user_id_fkey (
        email
      )
    `)
    .eq('status', 'approved')
    .gte('expires_at', now.toISOString())
    .lte('expires_at', warningThreshold.toISOString())
    .lt('expiry_warnings_sent', MAX_WARNINGS);

  if (warningError) {
    console.error('[KYC Expiry] Error fetching warning submissions:', warningError);
  } else if (warningSubmissions && warningSubmissions.length > 0) {
    for (const submission of warningSubmissions) {
      result.totalChecked++;

      // Check if enough time has passed since last warning
      const lastWarned = submission.last_expiry_warned_at
        ? new Date(submission.last_expiry_warned_at)
        : null;
      const daysSinceLastWarning = lastWarned
        ? Math.floor((now.getTime() - lastWarned.getTime()) / (1000 * 60 * 60 * 24))
        : Infinity;

      if (daysSinceLastWarning >= WARNING_INTERVAL_DAYS) {
        // Update warning count
        const { error: updateError } = await supabase
          .from('kyc_submissions')
          .update({
            expiry_warnings_sent: submission.expiry_warnings_sent + 1,
            last_expiry_warned_at: now.toISOString(),
          })
          .eq('id', submission.id);

        if (!updateError) {
          result.warningsSent++;

          const userEmail = (submission.user as { email?: string } | null)?.email;
          if (userEmail) {
            result.usersToNotify.push({
              userId: submission.user_id,
              email: userEmail,
              daysUntilExpiry: daysUntilExpiry(new Date(submission.expires_at!)),
              submissionId: submission.id,
            });
          }
        }
      }
    }
  }

  return result;
}

/**
 * Mark a KYC submission as requiring re-verification.
 * This updates the status to expired if it's past due,
 * but also handles early re-verification requests.
 *
 * @param submissionId - KYC submission ID
 * @param tenantId - Tenant ID for verification
 * @returns Success status
 */
export async function markForReverification(
  submissionId: string,
  tenantId: string
): Promise<{ success: boolean; error?: string }> {
  const supabase = createAdminClient();

  const { data: submission, error: fetchError } = await supabase
    .from('kyc_submissions')
    .select('id, user_id, status, expires_at')
    .eq('id', submissionId)
    .eq('tenant_id', tenantId)
    .single();

  if (fetchError || !submission) {
    return { success: false, error: 'Submission not found' };
  }

  // Only approved or expired submissions can be marked for re-verification
  if (!['approved', 'expired'].includes(submission.status)) {
    return { success: false, error: 'Submission is not in a valid state for re-verification' };
  }

  // Update status to expired to block investments
  const { error: updateError } = await supabase
    .from('kyc_submissions')
    .update({
      status: 'expired',
      expiry_warnings_sent: MAX_WARNINGS, // Stop further warnings
    })
    .eq('id', submissionId);

  if (updateError) {
    return { success: false, error: 'Failed to update submission' };
  }

  // Audit log
  await auditLog({
    tenantId,
    userId: submission.user_id,
    action: AuditAction.KYC_EXPIRED,
    entityType: EntityType.KYC,
    entityId: submissionId,
    oldValues: { status: submission.status },
    newValues: { status: 'expired', reason: 'marked_for_reverification' },
    ipAddress: null,
    userAgent: 'system/reverification-request',
  });

  return { success: true };
}

// ============================================================================
// NOTIFICATION HELPERS
// ============================================================================

/**
 * Generate email content for KYC expiry warning.
 *
 * @param daysRemaining - Days until expiry
 * @returns Email subject and body
 */
export function generateWarningEmailContent(daysRemaining: number): {
  subject: string;
  body: string;
} {
  let subject: string;
  let urgencyText: string;

  if (daysRemaining <= 7) {
    subject = `URGENT: Your KYC verification expires in ${daysRemaining} days`;
    urgencyText = 'Your KYC verification will expire very soon.';
  } else if (daysRemaining <= 14) {
    subject = `Reminder: Your KYC verification expires in ${daysRemaining} days`;
    urgencyText = 'Your KYC verification will expire in less than two weeks.';
  } else {
    subject = `Notice: Your KYC verification expires in ${daysRemaining} days`;
    urgencyText = 'Your KYC verification will expire within the next month.';
  }

  const body = `
Dear Investor,

${urgencyText}

Once your KYC verification expires, you will not be able to:
- Make new investments
- Participate in new offerings
- Transfer shares

To continue investing without interruption, please complete the re-verification process before your current verification expires.

To re-verify your account:
1. Log in to your account
2. Navigate to KYC Verification
3. Complete the verification process

If you have any questions, please contact our support team.

Best regards,
Ali's Investment Platform
  `.trim();

  return { subject, body };
}

/**
 * Generate email content for KYC expiration notification.
 *
 * @returns Email subject and body
 */
export function generateExpirationEmailContent(): {
  subject: string;
  body: string;
} {
  const subject = 'Your KYC verification has expired';

  const body = `
Dear Investor,

Your KYC verification has expired as of today.

As required by Saudi Capital Market Authority regulations, you must complete re-verification to continue investing on our platform.

Until you complete re-verification, you will not be able to:
- Make new investments
- Participate in new offerings
- Transfer shares

Your existing investments remain secure and you can still view your portfolio.

To re-verify your account:
1. Log in to your account
2. Navigate to KYC Verification
3. Complete the verification process

If you have any questions, please contact our support team.

Best regards,
Ali's Investment Platform
  `.trim();

  return { subject, body };
}
