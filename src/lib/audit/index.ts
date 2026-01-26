/**
 * Audit logging module for compliance tracking.
 *
 * Provides type-safe audit logging that captures who/what/when/from-where
 * for all user actions, meeting SEC-01 and SEC-02 requirements.
 *
 * @example
 * ```typescript
 * import { auditLog, AuditAction, EntityType } from '@/lib/audit';
 *
 * await auditLog({
 *   tenantId: user.tenant_id,
 *   userId: user.id,
 *   action: AuditAction.USER_LOGGED_IN,
 *   entityType: EntityType.USER,
 *   entityId: user.id,
 *   oldValues: null,
 *   newValues: { email: user.email },
 *   ipAddress: '1.2.3.4',
 *   userAgent: 'Mozilla/5.0...',
 * });
 * ```
 */

// Main exports
export { auditLog, AuditLogger } from './logger';

// Types and constants
export {
  AuditAction,
  EntityType,
  AuditLogSchema,
} from './types';

export type {
  AuditActionType,
  EntityTypeValue,
  AuditLogInput,
  AuditLogEntry,
  AuditLogFilters,
} from './types';
