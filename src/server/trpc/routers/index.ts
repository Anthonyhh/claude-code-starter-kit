/**
 * Root tRPC router combining all domain routers.
 */

import { router } from '../trpc';
import { auditRouter } from './audit';
import { authRouter } from './auth';
import { sessionRouter } from './session';

/**
 * Root router with all sub-routers.
 * Add new routers here as they are created.
 */
export const appRouter = router({
  audit: auditRouter,
  auth: authRouter,
  session: sessionRouter,
});

/**
 * Type definition for the full router.
 * Export this for client-side type inference.
 */
export type AppRouter = typeof appRouter;
