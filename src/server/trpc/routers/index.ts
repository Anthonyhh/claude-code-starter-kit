/**
 * Root tRPC router combining all domain routers.
 */

import { router } from '../trpc';
import { adminRouter } from './admin';
import { auditRouter } from './audit';
import { authRouter } from './auth';
import { complianceRouter } from './compliance';
import { kycRouter } from './kyc';
import { sessionRouter } from './session';

/**
 * Root router with all sub-routers.
 * Add new routers here as they are created.
 */
export const appRouter = router({
  admin: adminRouter,
  audit: auditRouter,
  auth: authRouter,
  compliance: complianceRouter,
  kyc: kycRouter,
  session: sessionRouter,
});

/**
 * Type definition for the full router.
 * Export this for client-side type inference.
 */
export type AppRouter = typeof appRouter;
