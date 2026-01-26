/**
 * Session management tRPC router.
 *
 * Provides authenticated users ability to:
 * - View all active sessions with device/location info
 * - Revoke specific sessions
 * - Revoke all other sessions (sign out everywhere else)
 *
 * AUTH-07/AUTH-08: Session visibility and management
 */

import { z } from 'zod';
import { router, protectedProcedure } from '../trpc';
import {
  getActiveSessions,
  revokeSession,
  revokeAllOtherSessions,
} from '@/lib/auth/session';

/**
 * Session router with protected procedures.
 */
export const sessionRouter = router({
  /**
   * Get all active sessions for current user.
   * Returns session list with device/location info and current session flag.
   */
  list: protectedProcedure
    .query(async ({ ctx }) => {
      const sessions = await getActiveSessions(ctx.user.id);

      // We don't have sessionId in context yet, but we can mark based on IP/UA match
      // For now, mark the most recent session as "likely current"
      // TODO: Store sessionId in cookie/context for accurate marking
      return sessions.map((session, index) => ({
        ...session,
        isCurrent: index === 0 && session.ipAddress === ctx.ipAddress,
      }));
    }),

  /**
   * Revoke a specific session.
   * User can only revoke their own sessions.
   */
  revoke: protectedProcedure
    .input(z.object({
      sessionId: z.string().uuid(),
    }))
    .mutation(async ({ ctx, input }) => {
      await revokeSession(
        input.sessionId,
        ctx.user.id,
        ctx.tenantId,
        ctx.ipAddress,
        ctx.userAgent
      );

      return { success: true };
    }),

  /**
   * Revoke all sessions except current.
   * Signs user out of all other devices.
   */
  revokeAll: protectedProcedure
    .mutation(async ({ ctx }) => {
      // Get most recent session (assume current) to exclude
      const sessions = await getActiveSessions(ctx.user.id);
      const currentSession = sessions.find(s => s.ipAddress === ctx.ipAddress);

      if (!currentSession) {
        // No matching session found, revoke all
        const count = await revokeAllOtherSessions(
          '', // No session to exclude
          ctx.user.id,
          ctx.tenantId,
          ctx.ipAddress,
          ctx.userAgent
        );
        return { success: true, revokedCount: count };
      }

      const count = await revokeAllOtherSessions(
        currentSession.id,
        ctx.user.id,
        ctx.tenantId,
        ctx.ipAddress,
        ctx.userAgent
      );

      return { success: true, revokedCount: count };
    }),
});
