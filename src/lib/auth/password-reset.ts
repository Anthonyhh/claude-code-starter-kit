/**
 * Password reset utilities for AUTH-10 requirement.
 *
 * Uses Supabase Auth's built-in password reset flow:
 * - Secure token generation and email delivery
 * - 1-hour token expiry (Supabase default)
 * - k-anonymity breach check on new password
 * - Full audit trail for compliance
 */

import { createClient, createAdminClient } from '@/lib/supabase/server';
import { validatePassword } from './password';
import { auditLog, AuditAction, EntityType } from '@/lib/audit';

/**
 * Request password reset email.
 * Supabase handles secure token generation and email delivery.
 *
 * SECURITY: Always returns success to prevent email enumeration attacks.
 * Actual success/failure is only visible in server logs.
 *
 * @param email - User's email address
 * @param ipAddress - Request IP for audit logging
 * @param userAgent - Request user agent for audit logging
 * @returns Always returns success (prevents enumeration)
 */
export async function requestPasswordReset(
  email: string,
  ipAddress: string | null,
  userAgent: string | null
): Promise<{ success: boolean; error?: string }> {
  const supabase = await createClient();

  // Get user to find tenant_id for audit log (optional - don't fail if not found)
  const adminClient = createAdminClient();
  const { data: user } = await adminClient
    .from('users')
    .select('id, tenant_id')
    .eq('email', email.toLowerCase().trim())
    .maybeSingle();

  // Request password reset via Supabase Auth
  const { error } = await supabase.auth.resetPasswordForEmail(email.toLowerCase().trim(), {
    redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/reset-password/confirm`,
  });

  if (error) {
    // Log error but don't expose to user (prevents enumeration)
    console.error('[PasswordReset] Supabase error:', error.message);
  }

  // Audit log (even if user doesn't exist, for security monitoring)
  await auditLog({
    tenantId: user?.tenant_id || 'system',
    userId: user?.id || null,
    action: AuditAction.PASSWORD_RESET_REQUESTED,
    entityType: EntityType.USER,
    entityId: user?.id || null,
    oldValues: null,
    newValues: { email: email.toLowerCase().trim(), user_found: !!user },
    ipAddress,
    userAgent,
  });

  // Always return success to prevent email enumeration
  return { success: true };
}

/**
 * Complete password reset with new password.
 * User must be authenticated via the reset token (handled by Supabase).
 *
 * @param newPassword - The new password (will be validated)
 * @param ipAddress - Request IP for audit logging
 * @param userAgent - Request user agent for audit logging
 * @returns Success or validation errors
 */
export async function resetPassword(
  newPassword: string,
  ipAddress: string | null,
  userAgent: string | null
): Promise<{ success: boolean; errors?: string[] }> {
  const supabase = await createClient();

  // Get current user (must be authenticated via reset token)
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError || !user) {
    return { success: false, errors: ['Invalid or expired reset link. Please request a new one.'] };
  }

  // Validate new password (including breach check)
  const validation = await validatePassword(newPassword);
  if (!validation.valid) {
    return { success: false, errors: validation.errors };
  }

  // Update password via Supabase Auth
  const { error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    console.error('[PasswordReset] Update failed:', error.message);
    return { success: false, errors: ['Failed to update password. Please try again.'] };
  }

  // Get tenant_id for audit log
  const adminClient = createAdminClient();
  const { data: userRecord } = await adminClient
    .from('users')
    .select('tenant_id')
    .eq('id', user.id)
    .single();

  // Audit log successful password reset
  await auditLog({
    tenantId: userRecord?.tenant_id || 'system',
    userId: user.id,
    action: AuditAction.PASSWORD_RESET_COMPLETED,
    entityType: EntityType.USER,
    entityId: user.id,
    oldValues: null,
    newValues: { reset_completed: true },
    ipAddress,
    userAgent,
  });

  return { success: true };
}

/**
 * Change password for authenticated user (from settings page).
 * Requires current password verification before allowing change.
 *
 * @param currentPassword - User's current password for verification
 * @param newPassword - The new password (will be validated)
 * @param userId - User's ID
 * @param tenantId - User's tenant ID
 * @param ipAddress - Request IP for audit logging
 * @param userAgent - Request user agent for audit logging
 * @returns Success or validation errors
 */
export async function changePassword(
  currentPassword: string,
  newPassword: string,
  userId: string,
  tenantId: string,
  ipAddress: string | null,
  userAgent: string | null
): Promise<{ success: boolean; errors?: string[] }> {
  const supabase = await createClient();

  // Validate new password (including breach check)
  const validation = await validatePassword(newPassword);
  if (!validation.valid) {
    return { success: false, errors: validation.errors };
  }

  // Verify current password by attempting reauthentication
  const { data: { user }, error: getUserError } = await supabase.auth.getUser();
  if (getUserError || !user) {
    return { success: false, errors: ['Not authenticated. Please log in again.'] };
  }

  // Get user email for reauthentication
  const adminClient = createAdminClient();
  const { data: userRecord, error: recordError } = await adminClient
    .from('users')
    .select('email')
    .eq('id', userId)
    .single();

  if (recordError || !userRecord?.email) {
    return { success: false, errors: ['User record not found.'] };
  }

  // Reauthenticate with current password to verify identity
  const { error: authError } = await supabase.auth.signInWithPassword({
    email: userRecord.email,
    password: currentPassword,
  });

  if (authError) {
    // Log failed attempt for security monitoring
    await auditLog({
      tenantId,
      userId,
      action: AuditAction.LOGIN_FAILED,
      entityType: EntityType.USER,
      entityId: userId,
      oldValues: null,
      newValues: { reason: 'Incorrect current password during password change' },
      ipAddress,
      userAgent,
    });

    return { success: false, errors: ['Current password is incorrect.'] };
  }

  // Update to new password
  const { error: updateError } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (updateError) {
    console.error('[PasswordChange] Update failed:', updateError.message);
    return { success: false, errors: ['Failed to update password. Please try again.'] };
  }

  // Audit log successful password change
  await auditLog({
    tenantId,
    userId,
    action: AuditAction.PASSWORD_CHANGED,
    entityType: EntityType.USER,
    entityId: userId,
    oldValues: null,
    newValues: { changed_via: 'settings' },
    ipAddress,
    userAgent,
  });

  return { success: true };
}
