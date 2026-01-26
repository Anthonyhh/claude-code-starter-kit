/**
 * tRPC router for audit log operations.
 *
 * SEC-03: Provides admin access to query and export audit logs
 * for CMA compliance reporting.
 *
 * All procedures are admin-only to protect sensitive audit data.
 */

import { z } from 'zod';
import { router, adminProcedure } from '../trpc';
import { AuditAction, EntityType } from '@/lib/audit/types';
import { auditLog } from '@/lib/audit/logger';

/**
 * Input schema for listing audit logs.
 */
const listInputSchema = z.object({
  userId: z.string().uuid().optional(),
  action: z.string().optional(),
  entityType: z.string().optional(),
  startDate: z.string().datetime().optional(),
  endDate: z.string().datetime().optional(),
  limit: z.number().min(1).max(100).default(50),
  offset: z.number().min(0).default(0),
});

/**
 * Input schema for exporting audit logs.
 */
const exportInputSchema = z.object({
  userId: z.string().uuid().optional(),
  action: z.string().optional(),
  startDate: z.string().datetime(),
  endDate: z.string().datetime(),
});

export const auditRouter = router({
  /**
   * List audit logs with filtering and pagination.
   * Admin only - returns paginated audit log entries.
   */
  list: adminProcedure
    .input(listInputSchema)
    .query(async ({ ctx, input }) => {
      let query = ctx.supabase
        .from('audit_logs')
        .select('*', { count: 'exact' })
        .eq('tenant_id', ctx.tenantId)
        .order('created_at', { ascending: false })
        .range(input.offset, input.offset + input.limit - 1);

      if (input.userId) {
        query = query.eq('user_id', input.userId);
      }
      if (input.action) {
        query = query.eq('action', input.action);
      }
      if (input.entityType) {
        query = query.eq('entity_type', input.entityType);
      }
      if (input.startDate) {
        query = query.gte('created_at', input.startDate);
      }
      if (input.endDate) {
        query = query.lte('created_at', input.endDate);
      }

      const { data, error, count } = await query;

      if (error) {
        throw error;
      }

      return {
        logs: data ?? [],
        total: count ?? 0,
        limit: input.limit,
        offset: input.offset,
      };
    }),

  /**
   * Get a single audit log entry by ID.
   * Admin only.
   */
  getById: adminProcedure
    .input(z.object({ id: z.string().uuid() }))
    .query(async ({ ctx, input }) => {
      const { data, error } = await ctx.supabase
        .from('audit_logs')
        .select('*')
        .eq('id', input.id)
        .eq('tenant_id', ctx.tenantId)
        .single();

      if (error) {
        throw error;
      }

      return data;
    }),

  /**
   * Get available actions for filtering.
   * Returns all unique action types in the tenant's logs.
   */
  getActions: adminProcedure.query(async ({ ctx }) => {
    const { data, error } = await ctx.supabase
      .from('audit_logs')
      .select('action')
      .eq('tenant_id', ctx.tenantId);

    if (error) {
      throw error;
    }

    // Get unique actions
    const uniqueActions = [...new Set(data?.map((d) => d.action) ?? [])].sort();
    return uniqueActions;
  }),

  /**
   * Export audit logs to CSV format.
   * Admin only - generates downloadable CSV.
   *
   * Also logs the export action itself for compliance.
   */
  exportCSV: adminProcedure
    .input(exportInputSchema)
    .mutation(async ({ ctx, input }) => {
      // Log the export action itself
      await auditLog({
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        action: AuditAction.ADMIN_EXPORTED_AUDIT_LOG,
        entityType: EntityType.AUDIT_LOG,
        entityId: null,
        oldValues: null,
        newValues: { format: 'csv', filters: input },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      // Fetch logs with filters
      let query = ctx.supabase
        .from('audit_logs')
        .select('*, user:users(email)')
        .eq('tenant_id', ctx.tenantId)
        .gte('created_at', input.startDate)
        .lte('created_at', input.endDate)
        .order('created_at', { ascending: true });

      if (input.userId) {
        query = query.eq('user_id', input.userId);
      }
      if (input.action) {
        query = query.eq('action', input.action);
      }

      const { data, error } = await query;

      if (error) {
        throw error;
      }

      // Generate CSV
      const headers = [
        'ID',
        'Timestamp',
        'User ID',
        'User Email',
        'Action',
        'Entity Type',
        'Entity ID',
        'IP Address',
        'User Agent',
      ];

      const rows = (data ?? []).map((row) => {
        const userEmail = Array.isArray(row.user) ? row.user[0]?.email : row.user?.email;
        return [
          row.id,
          row.created_at,
          row.user_id ?? 'SYSTEM',
          userEmail ?? '',
          row.action,
          row.entity_type,
          row.entity_id ?? '',
          row.ip_address ?? '',
          (row.user_agent ?? '').substring(0, 100),
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(',');
      });

      const csv = [headers.join(','), ...rows].join('\n');

      return {
        csv,
        count: data?.length ?? 0,
        filename: `audit-logs-${input.startDate.split('T')[0]}-to-${input.endDate.split('T')[0]}.csv`,
      };
    }),

  /**
   * Get audit log statistics for a date range.
   * Admin only - returns summary stats for compliance dashboard.
   */
  getStats: adminProcedure
    .input(
      z.object({
        startDate: z.string().datetime(),
        endDate: z.string().datetime(),
      })
    )
    .query(async ({ ctx, input }) => {
      const { data, error } = await ctx.supabase
        .from('audit_logs')
        .select('action, user_id')
        .eq('tenant_id', ctx.tenantId)
        .gte('created_at', input.startDate)
        .lte('created_at', input.endDate);

      if (error) {
        throw error;
      }

      const logs = data ?? [];

      // Calculate stats
      const actionCounts: Record<string, number> = {};
      const uniqueUsers = new Set<string>();

      for (const log of logs) {
        actionCounts[log.action] = (actionCounts[log.action] ?? 0) + 1;
        if (log.user_id) {
          uniqueUsers.add(log.user_id);
        }
      }

      return {
        totalActions: logs.length,
        uniqueUsers: uniqueUsers.size,
        actionBreakdown: actionCounts,
        dateRange: {
          start: input.startDate,
          end: input.endDate,
        },
      };
    }),
});

export type AuditRouter = typeof auditRouter;
