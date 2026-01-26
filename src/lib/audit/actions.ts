/**
 * Server actions for audit logging.
 *
 * These functions are used by authentication flows and other
 * server-side code to log user actions.
 *
 * SEC-01/SEC-02: Captures who/what/when/from-where for compliance.
 */

'use server';

import { headers } from 'next/headers';
import { auditLog } from './logger';
import { AuditAction, EntityType } from './types';
import type { AuditActionType, EntityTypeValue } from './types';

/**
 * Extract request metadata from headers.
 * Used to capture IP address and user agent for audit logs.
 */
async function getRequestMetadata() {
  const headersList = await headers();
  return {
    ipAddress: headersList.get('x-forwarded-for') ?? headersList.get('x-real-ip'),
    userAgent: headersList.get('user-agent'),
  };
}

/**
 * Log an authentication-related action.
 *
 * @param action - The type of auth action (login, logout, register, etc.)
 * @param userId - The user ID (null for failed login attempts)
 * @param tenantId - The tenant ID
 * @param details - Additional details to log (optional)
 */
export async function logAuthAction(
  action: AuditActionType,
  userId: string | null,
  tenantId: string,
  details?: Record<string, unknown>
): Promise<void> {
  const { ipAddress, userAgent } = await getRequestMetadata();

  await auditLog({
    tenantId,
    userId,
    action,
    entityType: EntityType.USER,
    entityId: userId,
    oldValues: null,
    newValues: details ?? null,
    ipAddress,
    userAgent,
  });
}

/**
 * Log a session-related action.
 *
 * @param action - The type of session action
 * @param userId - The user ID
 * @param tenantId - The tenant ID
 * @param sessionId - The session ID being acted upon
 * @param details - Additional details to log (optional)
 */
export async function logSessionAction(
  action: AuditActionType,
  userId: string,
  tenantId: string,
  sessionId: string,
  details?: Record<string, unknown>
): Promise<void> {
  const { ipAddress, userAgent } = await getRequestMetadata();

  await auditLog({
    tenantId,
    userId,
    action,
    entityType: EntityType.SESSION,
    entityId: sessionId,
    oldValues: null,
    newValues: details ?? null,
    ipAddress,
    userAgent,
  });
}

/**
 * Log a KYC-related action.
 *
 * @param action - The type of KYC action
 * @param userId - The user ID
 * @param tenantId - The tenant ID
 * @param kycSubmissionId - The KYC submission ID
 * @param oldValues - Previous values (for updates)
 * @param newValues - New values
 */
export async function logKYCAction(
  action: AuditActionType,
  userId: string,
  tenantId: string,
  kycSubmissionId: string,
  oldValues: Record<string, unknown> | null,
  newValues: Record<string, unknown> | null
): Promise<void> {
  const { ipAddress, userAgent } = await getRequestMetadata();

  await auditLog({
    tenantId,
    userId,
    action,
    entityType: EntityType.KYC_SUBMISSION,
    entityId: kycSubmissionId,
    oldValues,
    newValues,
    ipAddress,
    userAgent,
  });
}

/**
 * Log an admin action.
 *
 * @param action - The type of admin action
 * @param adminUserId - The admin user ID
 * @param tenantId - The tenant ID
 * @param entityType - The type of entity being acted upon
 * @param entityId - The ID of the entity
 * @param details - Additional details to log
 */
export async function logAdminAction(
  action: AuditActionType,
  adminUserId: string,
  tenantId: string,
  entityType: EntityTypeValue,
  entityId: string | null,
  details?: Record<string, unknown>
): Promise<void> {
  const { ipAddress, userAgent } = await getRequestMetadata();

  await auditLog({
    tenantId,
    userId: adminUserId,
    action,
    entityType,
    entityId,
    oldValues: null,
    newValues: details ?? null,
    ipAddress,
    userAgent,
  });
}

/**
 * Log a profile update action.
 *
 * @param userId - The user ID
 * @param tenantId - The tenant ID
 * @param profileId - The profile ID
 * @param oldValues - Previous profile values
 * @param newValues - New profile values
 */
export async function logProfileUpdate(
  userId: string,
  tenantId: string,
  profileId: string,
  oldValues: Record<string, unknown>,
  newValues: Record<string, unknown>
): Promise<void> {
  const { ipAddress, userAgent } = await getRequestMetadata();

  await auditLog({
    tenantId,
    userId,
    action: AuditAction.PROFILE_UPDATED,
    entityType: EntityType.PROFILE,
    entityId: profileId,
    oldValues,
    newValues,
    ipAddress,
    userAgent,
  });
}

// Re-export action constants for convenience
export { AuditAction, EntityType };
