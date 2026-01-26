/**
 * Email notification service using Resend.
 *
 * Handles sending KYC status notification emails with templates.
 * KYC-06: User receives notification on KYC status change.
 */

import { Resend } from 'resend';
import {
  type KYCStatusEmailInput,
  type EmailSendResult,
  type KYCNotificationStatus,
  KYCStatusEmailInputSchema,
  getEmailConfig,
} from './types';

// ============================================================================
// EMAIL CLIENT
// ============================================================================

let resendClient: Resend | null = null;

/**
 * Get or create Resend client.
 */
function getResendClient(): Resend | null {
  const config = getEmailConfig();

  if (!config.enabled) {
    return null;
  }

  if (!resendClient && config.apiKey) {
    resendClient = new Resend(config.apiKey);
  }

  return resendClient;
}

// ============================================================================
// EMAIL TEMPLATES
// ============================================================================

/**
 * Generate subject line for KYC status email.
 */
function getKYCSubject(status: KYCNotificationStatus): string {
  switch (status) {
    case 'approved':
      return 'Your KYC verification has been approved';
    case 'rejected':
      return 'Your KYC verification requires attention';
    case 'more_info_requested':
      return 'Additional documents needed for KYC verification';
  }
}

/**
 * Generate HTML body for KYC approved email.
 */
function generateApprovedEmailHtml(input: KYCStatusEmailInput): string {
  const greeting = input.firstName ? `Dear ${input.firstName}` : 'Dear Investor';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>KYC Approved</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 30px; border-radius: 12px 12px 0 0;">
    <h1 style="color: #ffffff; margin: 0; font-size: 24px;">DICPOS</h1>
  </div>

  <div style="background: #ffffff; padding: 30px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
    <div style="background: #ecfdf5; border: 1px solid #10b981; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
      <p style="margin: 0; color: #065f46; font-weight: 600;">
        <span style="font-size: 20px;">&#10003;</span> KYC Verification Approved
      </p>
    </div>

    <p style="color: #1e293b; margin-bottom: 16px;">${greeting},</p>

    <p style="color: #475569; margin-bottom: 16px;">
      Congratulations! Your KYC verification has been successfully reviewed and <strong>approved</strong>.
    </p>

    <p style="color: #475569; margin-bottom: 16px;">
      You now have full access to the DICPOS investment platform. You can:
    </p>

    <ul style="color: #475569; margin-bottom: 24px; padding-left: 20px;">
      <li>Browse available investment opportunities</li>
      <li>Make investments in approved deals</li>
      <li>Track your portfolio performance</li>
    </ul>

    ${input.statusUrl ? `
    <div style="text-align: center; margin: 32px 0;">
      <a href="${input.statusUrl}" style="background: #0f172a; color: #ffffff; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
        View Your Dashboard
      </a>
    </div>
    ` : ''}

    <p style="color: #475569; margin-bottom: 16px;">
      Your verification is valid for 12 months. We will notify you before it expires.
    </p>

    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;">

    <p style="color: #64748b; font-size: 14px; margin-bottom: 8px;">
      Reference: ${input.submissionId}
    </p>

    <p style="color: #64748b; font-size: 14px;">
      If you have any questions, please contact our support team.
    </p>
  </div>

  <div style="text-align: center; padding: 20px; color: #94a3b8; font-size: 12px;">
    <p>&copy; ${new Date().getFullYear()} DICPOS. All rights reserved.</p>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Generate HTML body for KYC rejected email.
 */
function generateRejectedEmailHtml(input: KYCStatusEmailInput): string {
  const greeting = input.firstName ? `Dear ${input.firstName}` : 'Dear Investor';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>KYC Rejected</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 30px; border-radius: 12px 12px 0 0;">
    <h1 style="color: #ffffff; margin: 0; font-size: 24px;">DICPOS</h1>
  </div>

  <div style="background: #ffffff; padding: 30px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
    <div style="background: #fef2f2; border: 1px solid #ef4444; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
      <p style="margin: 0; color: #991b1b; font-weight: 600;">
        KYC Verification Unsuccessful
      </p>
    </div>

    <p style="color: #1e293b; margin-bottom: 16px;">${greeting},</p>

    <p style="color: #475569; margin-bottom: 16px;">
      We have reviewed your KYC submission and unfortunately we were unable to approve it at this time.
    </p>

    ${input.reason ? `
    <div style="background: #f8fafc; border-left: 4px solid #ef4444; padding: 16px; margin-bottom: 24px;">
      <p style="margin: 0 0 8px; color: #475569; font-weight: 600;">Reason for rejection:</p>
      <p style="margin: 0; color: #64748b;">${input.reason}</p>
    </div>
    ` : ''}

    <p style="color: #475569; margin-bottom: 16px;">
      <strong>Good news:</strong> You can resubmit your documents with the corrected information.
    </p>

    ${input.resubmitUrl ? `
    <div style="text-align: center; margin: 32px 0;">
      <a href="${input.resubmitUrl}" style="background: #0f172a; color: #ffffff; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
        Resubmit Documents
      </a>
    </div>
    ` : ''}

    <p style="color: #475569; margin-bottom: 16px;">
      Please ensure your documents are:
    </p>

    <ul style="color: #475569; margin-bottom: 24px; padding-left: 20px;">
      <li>Clear and readable (not blurry or cropped)</li>
      <li>Valid and not expired</li>
      <li>Matching your registered information</li>
    </ul>

    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;">

    <p style="color: #64748b; font-size: 14px; margin-bottom: 8px;">
      Reference: ${input.submissionId}
    </p>

    <p style="color: #64748b; font-size: 14px;">
      If you believe this was in error or need assistance, please contact our support team.
    </p>
  </div>

  <div style="text-align: center; padding: 20px; color: #94a3b8; font-size: 12px;">
    <p>&copy; ${new Date().getFullYear()} DICPOS. All rights reserved.</p>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Generate HTML body for more info requested email.
 */
function generateMoreInfoEmailHtml(input: KYCStatusEmailInput): string {
  const greeting = input.firstName ? `Dear ${input.firstName}` : 'Dear Investor';

  return `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Additional Information Needed</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #1e293b; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background: linear-gradient(135deg, #0f172a 0%, #1e293b 100%); padding: 30px; border-radius: 12px 12px 0 0;">
    <h1 style="color: #ffffff; margin: 0; font-size: 24px;">DICPOS</h1>
  </div>

  <div style="background: #ffffff; padding: 30px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 12px 12px;">
    <div style="background: #fffbeb; border: 1px solid #f59e0b; border-radius: 8px; padding: 16px; margin-bottom: 24px;">
      <p style="margin: 0; color: #92400e; font-weight: 600;">
        Additional Information Required
      </p>
    </div>

    <p style="color: #1e293b; margin-bottom: 16px;">${greeting},</p>

    <p style="color: #475569; margin-bottom: 16px;">
      We are reviewing your KYC submission and need some additional information or documents to complete the verification process.
    </p>

    ${input.reason ? `
    <div style="background: #f8fafc; border-left: 4px solid #f59e0b; padding: 16px; margin-bottom: 24px;">
      <p style="margin: 0 0 8px; color: #475569; font-weight: 600;">What we need:</p>
      <p style="margin: 0; color: #64748b;">${input.reason}</p>
    </div>
    ` : ''}

    ${input.resubmitUrl ? `
    <div style="text-align: center; margin: 32px 0;">
      <a href="${input.resubmitUrl}" style="background: #0f172a; color: #ffffff; padding: 14px 28px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
        Provide Additional Information
      </a>
    </div>
    ` : ''}

    <p style="color: #475569; margin-bottom: 16px;">
      Please submit the requested information as soon as possible to avoid delays in your verification.
    </p>

    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;">

    <p style="color: #64748b; font-size: 14px; margin-bottom: 8px;">
      Reference: ${input.submissionId}
    </p>

    <p style="color: #64748b; font-size: 14px;">
      If you have any questions, please contact our support team.
    </p>
  </div>

  <div style="text-align: center; padding: 20px; color: #94a3b8; font-size: 12px;">
    <p>&copy; ${new Date().getFullYear()} DICPOS. All rights reserved.</p>
  </div>
</body>
</html>
  `.trim();
}

/**
 * Generate plain text body for KYC email.
 */
function generatePlainText(input: KYCStatusEmailInput): string {
  const greeting = input.firstName ? `Dear ${input.firstName}` : 'Dear Investor';

  switch (input.status) {
    case 'approved':
      return `
${greeting},

Congratulations! Your KYC verification has been successfully reviewed and approved.

You now have full access to the DICPOS investment platform.

Your verification is valid for 12 months. We will notify you before it expires.

Reference: ${input.submissionId}

---
DICPOS - Digital Investment Club Platform
      `.trim();

    case 'rejected':
      return `
${greeting},

We have reviewed your KYC submission and unfortunately we were unable to approve it at this time.

${input.reason ? `Reason: ${input.reason}\n` : ''}
You can resubmit your documents with the corrected information.

${input.resubmitUrl ? `Resubmit here: ${input.resubmitUrl}\n` : ''}
Reference: ${input.submissionId}

---
DICPOS - Digital Investment Club Platform
      `.trim();

    case 'more_info_requested':
      return `
${greeting},

We are reviewing your KYC submission and need some additional information or documents to complete the verification process.

${input.reason ? `What we need: ${input.reason}\n` : ''}
${input.resubmitUrl ? `Provide additional information here: ${input.resubmitUrl}\n` : ''}
Please submit the requested information as soon as possible to avoid delays.

Reference: ${input.submissionId}

---
DICPOS - Digital Investment Club Platform
      `.trim();
  }
}

/**
 * Generate HTML body based on status.
 */
function generateHtmlBody(input: KYCStatusEmailInput): string {
  switch (input.status) {
    case 'approved':
      return generateApprovedEmailHtml(input);
    case 'rejected':
      return generateRejectedEmailHtml(input);
    case 'more_info_requested':
      return generateMoreInfoEmailHtml(input);
  }
}

// ============================================================================
// SEND EMAIL FUNCTIONS
// ============================================================================

/**
 * Send KYC status notification email.
 *
 * @param input - Email input with recipient and status details
 * @returns Result indicating success or failure
 *
 * @example
 * ```ts
 * const result = await sendKYCStatusEmail({
 *   to: { email: 'user@example.com', name: 'John' },
 *   status: 'approved',
 *   firstName: 'John',
 *   submissionId: 'abc123',
 *   statusUrl: 'https://app.dicpos.com/kyc/status',
 * });
 * ```
 */
export async function sendKYCStatusEmail(
  input: KYCStatusEmailInput
): Promise<EmailSendResult> {
  try {
    // Validate input
    const validated = KYCStatusEmailInputSchema.parse(input);

    const config = getEmailConfig();

    // If emails are disabled, log and return success (dev/test mode)
    if (!config.enabled) {
      console.log('[Email] Emails disabled - would have sent:', {
        to: validated.to.email,
        status: validated.status,
        subject: getKYCSubject(validated.status),
      });
      return { success: true, messageId: 'disabled' };
    }

    const resend = getResendClient();
    if (!resend) {
      console.warn('[Email] Resend client not available');
      return {
        success: false,
        error: 'Email service not configured',
      };
    }

    // Generate email content
    const subject = getKYCSubject(validated.status);
    const html = generateHtmlBody(validated);
    const text = generatePlainText(validated);

    // Send email via Resend
    const { data, error } = await resend.emails.send({
      from: `${config.fromName} <${config.fromEmail}>`,
      to: validated.to.email,
      replyTo: config.replyTo,
      subject,
      html,
      text,
    });

    if (error) {
      console.error('[Email] Failed to send KYC status email:', error);
      return {
        success: false,
        error: error.message,
      };
    }

    console.log('[Email] KYC status email sent:', {
      to: validated.to.email,
      status: validated.status,
      messageId: data?.id,
    });

    return {
      success: true,
      messageId: data?.id,
    };
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    console.error('[Email] Error sending KYC status email:', errorMessage);

    return {
      success: false,
      error: errorMessage,
    };
  }
}

// Re-export types for convenience
export type { KYCStatusEmailInput, EmailSendResult, KYCNotificationStatus } from './types';
