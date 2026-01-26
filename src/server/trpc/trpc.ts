/**
 * tRPC server configuration and context creation.
 *
 * This file sets up the tRPC server with:
 * - Context with Supabase client and user/tenant info
 * - Base procedures (public, protected, admin)
 * - Middleware for authentication and tenant isolation
 */

import { initTRPC, TRPCError } from '@trpc/server';
import { createClient, createAdminClient } from '@/lib/supabase/server';
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Context available to all tRPC procedures.
 */
export interface Context {
  supabase: SupabaseClient;
  adminSupabase: SupabaseClient;
  user: {
    id: string;
    email: string;
    role: 'investor' | 'admin' | 'club_manager';
    tenantId: string;
  } | null;
  tenantId: string | null;
  ipAddress: string | null;
  userAgent: string | null;
}

/**
 * Create context for each tRPC request.
 * Called by the API route handler.
 */
export async function createContext(opts: {
  headers: Headers;
}): Promise<Context> {
  const supabase = await createClient();

  // Get current user from Supabase session
  const {
    data: { user: authUser },
  } = await supabase.auth.getUser();

  let user: Context['user'] = null;
  let tenantId: string | null = null;

  if (authUser) {
    // Fetch user details including role and tenant
    const { data: userData } = await supabase
      .from('users')
      .select('id, email, role, tenant_id')
      .eq('id', authUser.id)
      .single();

    if (userData) {
      user = {
        id: userData.id,
        email: userData.email,
        role: userData.role,
        tenantId: userData.tenant_id,
      };
      tenantId = userData.tenant_id;
    }
  }

  return {
    supabase,
    adminSupabase: createAdminClient(),
    user,
    tenantId,
    ipAddress: opts.headers.get('x-forwarded-for') ?? opts.headers.get('x-real-ip'),
    userAgent: opts.headers.get('user-agent'),
  };
}

/**
 * Initialize tRPC with context type.
 */
const t = initTRPC.context<Context>().create({
  errorFormatter({ shape }) {
    return shape;
  },
});

/**
 * Router factory.
 */
export const router = t.router;

/**
 * Merge routers.
 */
export const mergeRouters = t.mergeRouters;

/**
 * Public procedure - no authentication required.
 */
export const publicProcedure = t.procedure;

/**
 * Middleware that enforces authentication.
 */
const enforceAuth = t.middleware(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
      message: 'You must be logged in to perform this action',
    });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
      tenantId: ctx.tenantId as string,
    },
  });
});

/**
 * Protected procedure - requires authenticated user.
 */
export const protectedProcedure = t.procedure.use(enforceAuth);

/**
 * Middleware that enforces admin role.
 */
const enforceAdmin = t.middleware(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({
      code: 'UNAUTHORIZED',
      message: 'You must be logged in to perform this action',
    });
  }

  if (ctx.user.role !== 'admin') {
    throw new TRPCError({
      code: 'FORBIDDEN',
      message: 'You must be an admin to perform this action',
    });
  }

  return next({
    ctx: {
      ...ctx,
      user: ctx.user,
      tenantId: ctx.tenantId as string,
    },
  });
});

/**
 * Admin procedure - requires authenticated user with admin role.
 */
export const adminProcedure = t.procedure.use(enforceAdmin);
