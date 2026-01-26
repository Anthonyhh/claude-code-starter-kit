/**
 * Audit logging types for compliance tracking.
 * These enums must match the database enums in 00001_initial_schema.sql
 *
 * SEC-01/SEC-02: Immutable audit trail with who/what/when/from-where
 */

import { z } from 'zod';

/**
 * Audit action types covering all Phase 1 actions.
 * Matches PostgreSQL "AuditAction" enum in database.
 */
export const AuditAction = {
  // Authentication
  USER_REGISTERED: 'user_registered',
  USER_LOGGED_IN: 'user_logged_in',
  USER_LOGGED_OUT: 'user_logged_out',
  LOGIN_FAILED: 'login_failed',
  PASSWORD_CHANGED: 'password_changed',
  PASSWORD_RESET_REQUESTED: 'password_reset_requested',
  PASSWORD_RESET_COMPLETED: 'password_reset_completed',
  MFA_ENABLED: 'mfa_enabled',
  MFA_DISABLED: 'mfa_disabled',
  MFA_VERIFIED: 'mfa_verified',

  // User lifecycle
  USER_UPDATED: 'user_updated',
  USER_SUSPENDED: 'user_suspended',
  USER_REACTIVATED: 'user_reactivated',
  PROFILE_UPDATED: 'profile_updated',

  // Sessions
  SESSION_CREATED: 'session_created',
  SESSION_REVOKED: 'session_revoked',
  SESSION_EXPIRED: 'session_expired',

  // KYC
  KYC_SUBMITTED: 'kyc_submitted',
  KYC_DOCUMENT_UPLOADED: 'kyc_document_uploaded',
  KYC_UNDER_REVIEW: 'kyc_under_review',
  KYC_APPROVED: 'kyc_approved',
  KYC_REJECTED: 'kyc_rejected',
  KYC_EXPIRED: 'kyc_expired',
  KYC_MORE_INFO_REQUESTED: 'kyc_more_info_requested',
  KYC_RESUBMITTED: 'kyc_resubmitted',

  // Sanctions/PEP
  SANCTIONS_CHECK_COMPLETED: 'sanctions_check_completed',
  PEP_CHECK_COMPLETED: 'pep_check_completed',

  // Admin actions
  ADMIN_VIEWED_USER: 'admin_viewed_user',
  ADMIN_EXPORTED_AUDIT_LOG: 'admin_exported_audit_log',

  // Database triggers generate these (table_name + operation)
  USERS_CREATED: 'users_created',
  USERS_UPDATED: 'users_updated',
  USERS_DELETED: 'users_deleted',
  PROFILES_CREATED: 'profiles_created',
  PROFILES_UPDATED: 'profiles_updated',
  PROFILES_DELETED: 'profiles_deleted',
  KYC_SUBMISSIONS_CREATED: 'kyc_submissions_created',
  KYC_SUBMISSIONS_UPDATED: 'kyc_submissions_updated',
  KYC_SUBMISSIONS_DELETED: 'kyc_submissions_deleted',
  SESSIONS_CREATED: 'sessions_created',
  SESSIONS_UPDATED: 'sessions_updated',
  SESSIONS_DELETED: 'sessions_deleted',
} as const;

export type AuditActionType = (typeof AuditAction)[keyof typeof AuditAction];

/**
 * Entity types that can be audited.
 * Matches PostgreSQL "EntityType" enum in database.
 */
export const EntityType = {
  USER: 'user',
  PROFILE: 'profile',
  KYC: 'kyc',
  KYC_SUBMISSION: 'kyc_submission',
  SESSION: 'session',
  TENANT: 'tenant',
  AUDIT_LOG: 'audit_log',
} as const;

export type EntityTypeValue = (typeof EntityType)[keyof typeof EntityType];

/**
 * Zod schema for validating audit log input.
 * Used before inserting into database.
 */
export const AuditLogSchema = z.object({
  tenantId: z.string().uuid(),
  userId: z.string().uuid().nullable(),
  action: z.string(), // Allow any string to support trigger-generated actions
  entityType: z.string(), // Allow any string to support table names from triggers
  entityId: z.string().uuid().nullable(),
  oldValues: z.record(z.string(), z.unknown()).nullable(),
  newValues: z.record(z.string(), z.unknown()).nullable(),
  ipAddress: z.string().nullable(),
  userAgent: z.string().nullable(),
});

export type AuditLogInput = z.infer<typeof AuditLogSchema>;

/**
 * Audit log entry as returned from database.
 * Used for query results and reporting.
 */
export interface AuditLogEntry {
  id: string;
  tenant_id: string;
  user_id: string | null;
  action: string;
  entity_type: string;
  entity_id: string | null;
  old_values: Record<string, unknown> | null;
  new_values: Record<string, unknown> | null;
  ip_address: string | null;
  user_agent: string | null;
  created_at: string;
  // Optional joined fields
  user_email?: string;
}

/**
 * Filters for querying audit logs.
 */
export interface AuditLogFilters {
  userId?: string;
  action?: AuditActionType;
  entityType?: EntityTypeValue;
  startDate?: string;
  endDate?: string;
  limit?: number;
  offset?: number;
}
