/**
 * tRPC server exports.
 *
 * This is the main entry point for tRPC server-side code.
 */

export { appRouter, type AppRouter } from './routers';
export {
  createContext,
  router,
  publicProcedure,
  protectedProcedure,
  adminProcedure,
  type Context,
} from './trpc';
