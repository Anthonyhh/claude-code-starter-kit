/**
 * Notification types for the email notification system.
 *
 * Supports KYC status change notifications and extensible for future use.
 */

import { z } from 'zod';

// ============================================================================
// KYC STATUS TYPES
// ============================================================================

/**
 * KYC status values that trigger notifications.
 */
export type KYCNotificationStatus = 'approved' | 'rejected' | 'more_info_requested';

/**
 * Schema for validating KYC notification status.
 */
export const KYCNotificationStatusSchema = z.enum(['approved', 'rejected', 'more_info_requested']);

// ============================================================================
// EMAIL RECIPIENT
// ============================================================================

/**
 * Email recipient information.
 */
export interface EmailRecipient {
  email: string;
  name?: string;
}

/**
 * Schema for validating email recipient.
 */
export const EmailRecipientSchema = z.object({
  email: z.string().email(),
  name: z.string().optional(),
});

// ============================================================================
// KYC STATUS EMAIL INPUT
// ============================================================================

/**
 * Input for sending KYC status notification email.
 */
export interface KYCStatusEmailInput {
  to: EmailRecipient;
  status: KYCNotificationStatus;
  /** User's first name for personalization */
  firstName?: string;
  /** Reason for rejection or additional info request */
  reason?: string;
  /** Submission ID for reference */
  submissionId: string;
  /** Link to resubmit documents (for rejected/more_info_requested) */
  resubmitUrl?: string;
  /** Link to view KYC status */
  statusUrl?: string;
}

/**
 * Schema for validating KYC status email input.
 */
export const KYCStatusEmailInputSchema = z.object({
  to: EmailRecipientSchema,
  status: KYCNotificationStatusSchema,
  firstName: z.string().optional(),
  reason: z.string().optional(),
  submissionId: z.string().uuid(),
  resubmitUrl: z.string().url().optional(),
  statusUrl: z.string().url().optional(),
});

// ============================================================================
// EMAIL SEND RESULT
// ============================================================================

/**
 * Result of sending an email.
 */
export interface EmailSendResult {
  success: boolean;
  messageId?: string;
  error?: string;
}

// ============================================================================
// EMAIL TEMPLATE TYPES
// ============================================================================

/**
 * Email template names.
 */
export type EmailTemplateName =
  | 'kyc-approved'
  | 'kyc-rejected'
  | 'kyc-more-info-requested';

/**
 * Get template name from KYC status.
 */
export function getKYCTemplateFromStatus(status: KYCNotificationStatus): EmailTemplateName {
  switch (status) {
    case 'approved':
      return 'kyc-approved';
    case 'rejected':
      return 'kyc-rejected';
    case 'more_info_requested':
      return 'kyc-more-info-requested';
  }
}

// ============================================================================
// EMAIL CONFIGURATION
// ============================================================================

/**
 * Email configuration settings.
 */
export interface EmailConfig {
  /** Resend API key */
  apiKey: string;
  /** Sender email address */
  fromEmail: string;
  /** Sender name */
  fromName: string;
  /** Reply-to email address */
  replyTo?: string;
  /** Whether to enable emails (false in dev/test) */
  enabled: boolean;
}

/**
 * Default email configuration from environment.
 */
export function getEmailConfig(): EmailConfig {
  return {
    apiKey: process.env.RESEND_API_KEY ?? '',
    fromEmail: process.env.EMAIL_FROM ?? 'noreply@dicpos.com',
    fromName: process.env.EMAIL_FROM_NAME ?? 'DICPOS',
    replyTo: process.env.EMAIL_REPLY_TO,
    enabled: process.env.EMAIL_ENABLED === 'true' && !!process.env.RESEND_API_KEY,
  };
}
