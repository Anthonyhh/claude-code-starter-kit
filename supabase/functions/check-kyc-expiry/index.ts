/**
 * Supabase Edge Function: check-kyc-expiry
 *
 * KYC-10 requirement: Daily cron job to check KYC expiration.
 *
 * This function:
 * 1. Finds approved KYC submissions past their expiry date and marks them as expired
 * 2. Finds KYC submissions expiring within 30 days and queues warning notifications
 * 3. Sends email notifications via Resend (or Supabase email)
 *
 * Schedule: Run daily at 00:00 UTC
 * Trigger: pg_cron or Supabase scheduled function
 *
 * Environment variables required:
 * - SUPABASE_URL
 * - SUPABASE_SERVICE_ROLE_KEY
 * - RESEND_API_KEY (for email notifications)
 * - NOTIFICATION_FROM_EMAIL
 * - APP_URL
 */

import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2';

// ============================================================================
// CONSTANTS
// ============================================================================

const KYC_VALIDITY_MONTHS = 12;
const EXPIRY_WARNING_DAYS = 30;
const WARNING_INTERVAL_DAYS = 7;
const MAX_WARNINGS = 4;

// ============================================================================
// TYPES
// ============================================================================

interface KYCSubmission {
  id: string;
  user_id: string;
  tenant_id: string;
  status: string;
  expires_at: string | null;
  expiry_warnings_sent: number;
  last_expiry_warned_at: string | null;
}

interface User {
  id: string;
  email: string;
}

interface ExpiryCheckResult {
  totalChecked: number;
  expiredCount: number;
  warningsSent: number;
  emailsSent: number;
  errors: string[];
}

// ============================================================================
// HELPER FUNCTIONS
// ============================================================================

function daysUntilExpiry(expiresAt: string | null): number {
  if (!expiresAt) return -Infinity;
  const now = new Date();
  const expiry = new Date(expiresAt);
  const diffMs = expiry.getTime() - now.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

function generateWarningEmail(daysRemaining: number, appUrl: string): { subject: string; html: string } {
  let subject: string;
  let urgencyClass: string;
  let urgencyText: string;

  if (daysRemaining <= 7) {
    subject = `URGENT: Your KYC verification expires in ${daysRemaining} days`;
    urgencyClass = 'urgent';
    urgencyText = 'Your KYC verification will expire very soon.';
  } else if (daysRemaining <= 14) {
    subject = `Reminder: Your KYC verification expires in ${daysRemaining} days`;
    urgencyClass = 'warning';
    urgencyText = 'Your KYC verification will expire in less than two weeks.';
  } else {
    subject = `Notice: Your KYC verification expires in ${daysRemaining} days`;
    urgencyClass = 'notice';
    urgencyText = 'Your KYC verification will expire within the next month.';
  }

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #1e40af; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .content { background: #f8fafc; padding: 30px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px; }
    .urgent { border-left: 4px solid #dc2626; padding-left: 15px; margin: 20px 0; }
    .warning { border-left: 4px solid #f59e0b; padding-left: 15px; margin: 20px 0; }
    .notice { border-left: 4px solid #3b82f6; padding-left: 15px; margin: 20px 0; }
    .button { display: inline-block; background: #1e40af; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
    .restrictions { background: #fef3c7; padding: 15px; border-radius: 6px; margin: 20px 0; }
    .footer { text-align: center; color: #64748b; font-size: 12px; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>KYC Verification Expiring</h1>
  </div>
  <div class="content">
    <p>Dear Investor,</p>

    <div class="${urgencyClass}">
      <strong>${urgencyText}</strong>
      <p>Your verification expires in <strong>${daysRemaining} days</strong>.</p>
    </div>

    <div class="restrictions">
      <strong>After expiration, you will not be able to:</strong>
      <ul>
        <li>Make new investments</li>
        <li>Participate in new offerings</li>
        <li>Transfer shares</li>
      </ul>
    </div>

    <p>To continue investing without interruption, please complete the re-verification process before your current verification expires.</p>

    <a href="${appUrl}/kyc/upload" class="button">Re-verify Now</a>

    <p>If you have any questions, please contact our support team.</p>

    <p>Best regards,<br>Ali's Investment Platform</p>
  </div>
  <div class="footer">
    <p>This email was sent regarding your KYC verification status.</p>
    <p>As required by Saudi Capital Market Authority regulations.</p>
  </div>
</body>
</html>
  `.trim();

  return { subject, html };
}

function generateExpirationEmail(appUrl: string): { subject: string; html: string } {
  const subject = 'Your KYC verification has expired';

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; }
    .header { background: #dc2626; color: white; padding: 20px; text-align: center; border-radius: 8px 8px 0 0; }
    .content { background: #f8fafc; padding: 30px; border: 1px solid #e2e8f0; border-top: none; border-radius: 0 0 8px 8px; }
    .alert { background: #fef2f2; border: 1px solid #fecaca; padding: 15px; border-radius: 6px; margin: 20px 0; }
    .button { display: inline-block; background: #dc2626; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }
    .restrictions { background: #fef3c7; padding: 15px; border-radius: 6px; margin: 20px 0; }
    .reassurance { background: #ecfdf5; padding: 15px; border-radius: 6px; margin: 20px 0; }
    .footer { text-align: center; color: #64748b; font-size: 12px; margin-top: 20px; }
  </style>
</head>
<body>
  <div class="header">
    <h1>KYC Verification Expired</h1>
  </div>
  <div class="content">
    <p>Dear Investor,</p>

    <div class="alert">
      <strong>Your KYC verification has expired as of today.</strong>
    </div>

    <p>As required by Saudi Capital Market Authority regulations, you must complete re-verification to continue investing on our platform.</p>

    <div class="restrictions">
      <strong>Until you complete re-verification, you will not be able to:</strong>
      <ul>
        <li>Make new investments</li>
        <li>Participate in new offerings</li>
        <li>Transfer shares</li>
      </ul>
    </div>

    <div class="reassurance">
      <strong>Your existing investments remain secure</strong>
      <p>You can still view your portfolio and receive any distributions due.</p>
    </div>

    <a href="${appUrl}/kyc/upload" class="button">Re-verify Now</a>

    <p>If you have any questions, please contact our support team.</p>

    <p>Best regards,<br>Ali's Investment Platform</p>
  </div>
  <div class="footer">
    <p>This email was sent regarding your KYC verification status.</p>
    <p>As required by Saudi Capital Market Authority regulations.</p>
  </div>
</body>
</html>
  `.trim();

  return { subject, html };
}

async function sendEmail(
  to: string,
  subject: string,
  html: string,
  resendApiKey: string,
  fromEmail: string
): Promise<boolean> {
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [to],
        subject,
        html,
      }),
    });

    if (!response.ok) {
      const error = await response.text();
      console.error(`[KYC Expiry] Email send failed for ${to}:`, error);
      return false;
    }

    console.log(`[KYC Expiry] Email sent to ${to}`);
    return true;
  } catch (error) {
    console.error(`[KYC Expiry] Email error for ${to}:`, error);
    return false;
  }
}

async function createAuditLog(
  supabase: SupabaseClient,
  tenantId: string,
  userId: string,
  action: string,
  entityId: string,
  oldValues: Record<string, unknown> | null,
  newValues: Record<string, unknown>
): Promise<void> {
  try {
    await supabase.from('audit_logs').insert({
      tenant_id: tenantId,
      user_id: userId,
      action,
      entity_type: 'kyc',
      entity_id: entityId,
      old_values: oldValues,
      new_values: newValues,
      user_agent: 'system/kyc-expiry-cron',
      created_at: new Date().toISOString(),
    });
  } catch (error) {
    console.error('[KYC Expiry] Audit log error:', error);
  }
}

// ============================================================================
// MAIN HANDLER
// ============================================================================

Deno.serve(async (req) => {
  // Verify request is authorized (either from Supabase cron or with service key)
  const authHeader = req.headers.get('Authorization');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  // Allow local testing or verify auth
  if (authHeader !== `Bearer ${serviceRoleKey}` && !Deno.env.get('IS_LOCAL')) {
    console.warn('[KYC Expiry] Unauthorized request');
    return new Response(JSON.stringify({ error: 'Unauthorized' }), {
      status: 401,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  if (!supabaseUrl || !serviceRoleKey) {
    console.error('[KYC Expiry] Missing environment variables');
    return new Response(JSON.stringify({ error: 'Configuration error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }

  const supabase = createClient(supabaseUrl, serviceRoleKey);
  const resendApiKey = Deno.env.get('RESEND_API_KEY');
  const fromEmail = Deno.env.get('NOTIFICATION_FROM_EMAIL') || 'noreply@example.com';
  const appUrl = Deno.env.get('APP_URL') || 'https://app.example.com';
  const now = new Date();
  const warningThreshold = new Date();
  warningThreshold.setDate(warningThreshold.getDate() + EXPIRY_WARNING_DAYS);

  const result: ExpiryCheckResult = {
    totalChecked: 0,
    expiredCount: 0,
    warningsSent: 0,
    emailsSent: 0,
    errors: [],
  };

  console.log(`[KYC Expiry] Starting expiry check at ${now.toISOString()}`);

  try {
    // 1. Find and expire past-due KYC submissions
    const { data: expiredSubmissions, error: expiredError } = await supabase
      .from('kyc_submissions')
      .select(`
        id,
        user_id,
        tenant_id,
        expires_at,
        users!kyc_submissions_user_id_fkey (
          id,
          email
        )
      `)
      .eq('status', 'approved')
      .lt('expires_at', now.toISOString());

    if (expiredError) {
      console.error('[KYC Expiry] Error fetching expired submissions:', expiredError);
      result.errors.push(`Expired fetch error: ${expiredError.message}`);
    } else if (expiredSubmissions && expiredSubmissions.length > 0) {
      console.log(`[KYC Expiry] Found ${expiredSubmissions.length} expired submissions`);

      for (const submission of expiredSubmissions) {
        // Update status to expired
        const { error: updateError } = await supabase
          .from('kyc_submissions')
          .update({ status: 'expired' })
          .eq('id', submission.id);

        if (updateError) {
          console.error(`[KYC Expiry] Failed to expire ${submission.id}:`, updateError);
          result.errors.push(`Expire update error: ${submission.id}`);
          continue;
        }

        result.expiredCount++;

        // Audit log
        await createAuditLog(
          supabase,
          submission.tenant_id,
          submission.user_id,
          'kyc_expired',
          submission.id,
          { status: 'approved' },
          { status: 'expired', expired_at: now.toISOString() }
        );

        // Send expiration email
        const user = submission.users as unknown as User | null;
        if (user?.email && resendApiKey) {
          const { subject, html } = generateExpirationEmail(appUrl);
          const sent = await sendEmail(user.email, subject, html, resendApiKey, fromEmail);
          if (sent) result.emailsSent++;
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
        users!kyc_submissions_user_id_fkey (
          id,
          email
        )
      `)
      .eq('status', 'approved')
      .gte('expires_at', now.toISOString())
      .lte('expires_at', warningThreshold.toISOString())
      .lt('expiry_warnings_sent', MAX_WARNINGS);

    if (warningError) {
      console.error('[KYC Expiry] Error fetching warning submissions:', warningError);
      result.errors.push(`Warning fetch error: ${warningError.message}`);
    } else if (warningSubmissions && warningSubmissions.length > 0) {
      console.log(`[KYC Expiry] Found ${warningSubmissions.length} submissions needing warning check`);

      for (const submission of warningSubmissions) {
        result.totalChecked++;

        // Check if enough time has passed since last warning
        const lastWarned = submission.last_expiry_warned_at
          ? new Date(submission.last_expiry_warned_at)
          : null;
        const daysSinceLastWarning = lastWarned
          ? Math.floor((now.getTime() - lastWarned.getTime()) / (1000 * 60 * 60 * 24))
          : Infinity;

        if (daysSinceLastWarning < WARNING_INTERVAL_DAYS) {
          continue; // Skip, not enough time since last warning
        }

        // Update warning count
        const { error: updateError } = await supabase
          .from('kyc_submissions')
          .update({
            expiry_warnings_sent: submission.expiry_warnings_sent + 1,
            last_expiry_warned_at: now.toISOString(),
          })
          .eq('id', submission.id);

        if (updateError) {
          console.error(`[KYC Expiry] Failed to update warning for ${submission.id}:`, updateError);
          result.errors.push(`Warning update error: ${submission.id}`);
          continue;
        }

        result.warningsSent++;

        // Send warning email
        const user = submission.users as unknown as User | null;
        if (user?.email && resendApiKey) {
          const days = daysUntilExpiry(submission.expires_at);
          const { subject, html } = generateWarningEmail(days, appUrl);
          const sent = await sendEmail(user.email, subject, html, resendApiKey, fromEmail);
          if (sent) result.emailsSent++;
        }
      }
    }

    console.log('[KYC Expiry] Completed:', JSON.stringify(result));

    return new Response(JSON.stringify({
      success: true,
      timestamp: now.toISOString(),
      ...result,
    }), {
      headers: { 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('[KYC Expiry] Unexpected error:', error);
    return new Response(JSON.stringify({
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error',
      ...result,
    }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
