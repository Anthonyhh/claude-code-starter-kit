/**
 * Audit logging utility for compliance tracking.
 * Uses Supabase admin client to bypass RLS for system logging.
 *
 * SEC-01/SEC-02: Immutable audit trail with who/what/when/from-where
 *
 * IMPORTANT: Audit logging failures should NOT break user flows.
 * Errors are logged to console for monitoring but not re-thrown.
 */

import { createAdminClient } from '@/lib/supabase/server';
import type { AuditLogInput } from './types';
import { AuditLogSchema } from './types';

/**
 * AuditLogger class that handles all audit log operations.
 * Uses admin client to bypass RLS for system-level logging.
 */
export class AuditLogger {
  /**
   * Log an audit entry to the database.
   * Validates input with Zod schema before inserting.
   *
   * @param input - Audit log data to record
   * @returns void - Errors are caught and logged, not thrown
   */
  async log(input: AuditLogInput): Promise<void> {
    try {
      // Validate input
      const validated = AuditLogSchema.parse(input);

      // Get admin client (bypasses RLS)
      const supabase = createAdminClient();

      const { error } = await supabase.from('audit_logs').insert({
        tenant_id: validated.tenantId,
        user_id: validated.userId,
        action: validated.action,
        entity_type: validated.entityType,
        entity_id: validated.entityId,
        old_values: validated.oldValues,
        new_values: validated.newValues,
        ip_address: validated.ipAddress,
        user_agent: validated.userAgent,
        created_at: new Date().toISOString(),
      });

      if (error) {
        // Log to console but don't throw - audit failures shouldn't break user flows
        console.error('[AuditLogger] Failed to write audit log:', error.message);
        console.error('[AuditLogger] Input:', JSON.stringify(validated, null, 2));
      }
    } catch (validationError) {
      // Zod validation failed
      console.error('[AuditLogger] Validation error:', validationError);
      console.error('[AuditLogger] Invalid input:', JSON.stringify(input, null, 2));
    }
  }

  /**
   * Log multiple audit entries in a batch.
   * Useful for bulk operations.
   *
   * @param inputs - Array of audit log data to record
   */
  async logBatch(inputs: AuditLogInput[]): Promise<void> {
    // Process in parallel but don't fail if any individual log fails
    await Promise.all(inputs.map((input) => this.log(input)));
  }
}

// Singleton instance for convenient access
let auditLoggerInstance: AuditLogger | null = null;

function getAuditLogger(): AuditLogger {
  if (!auditLoggerInstance) {
    auditLoggerInstance = new AuditLogger();
  }
  return auditLoggerInstance;
}

/**
 * Convenience function to log an audit entry.
 * Equivalent to `new AuditLogger().log(input)`
 *
 * @param input - Audit log data to record
 *
 * @example
 * ```typescript
 * await auditLog({
 *   tenantId: user.tenant_id,
 *   userId: user.id,
 *   action: AuditAction.USER_LOGGED_IN,
 *   entityType: EntityType.USER,
 *   entityId: user.id,
 *   oldValues: null,
 *   newValues: { email: user.email },
 *   ipAddress: req.headers['x-forwarded-for'],
 *   userAgent: req.headers['user-agent'],
 * });
 * ```
 */
export async function auditLog(input: AuditLogInput): Promise<void> {
  return getAuditLogger().log(input);
}

// Re-export types for convenience
export { AuditAction, EntityType } from './types';
export type { AuditLogInput, AuditLogEntry, AuditActionType, EntityTypeValue } from './types';
