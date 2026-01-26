import { TRPCError } from '@trpc/server';
import { checkRateLimit, isAccountLocked } from '@/lib/security/rate-limiter';

/**
 * Context type for rate limit middleware
 */
interface RateLimitContext {
  ipAddress: string | null;
}

/**
 * Rate limit middleware options
 */
interface RateLimitMiddlewareOptions {
  ctx: RateLimitContext;
  next: () => Promise<unknown>;
  type?: 'login' | 'api';
}

/**
 * tRPC middleware for rate limiting API requests
 * Throws TOO_MANY_REQUESTS error when limit exceeded
 */
export async function rateLimitMiddleware(opts: RateLimitMiddlewareOptions) {
  const identifier = opts.ctx.ipAddress || 'anonymous';
  const type = opts.type || 'api';

  const result = await checkRateLimit(identifier, type);

  if (!result.success) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: `Rate limit exceeded. Try again in ${result.retryAfter} seconds.`,
    });
  }

  return opts.next();
}

/**
 * Login-specific rate limit middleware
 * Also checks for account lockout
 */
interface LoginRateLimitOptions {
  ctx: RateLimitContext;
  next: () => Promise<unknown>;
  input: { email?: string; phone?: string };
}

export async function loginRateLimitMiddleware(opts: LoginRateLimitOptions) {
  const identifier = opts.ctx.ipAddress || 'anonymous';
  const loginIdentifier = opts.input.email || opts.input.phone;

  // Check IP-based rate limit first
  const ipResult = await checkRateLimit(identifier, 'login');
  if (!ipResult.success) {
    throw new TRPCError({
      code: 'TOO_MANY_REQUESTS',
      message: `Too many login attempts. Try again in ${ipResult.retryAfter} seconds.`,
    });
  }

  // Check if the account is locked
  if (loginIdentifier) {
    const lockStatus = await isAccountLocked(loginIdentifier);
    if (lockStatus.locked) {
      const retryAfter = lockStatus.lockedUntil
        ? Math.ceil((lockStatus.lockedUntil.getTime() - Date.now()) / 1000)
        : 1800; // Default 30 minutes

      throw new TRPCError({
        code: 'TOO_MANY_REQUESTS',
        message: `Account locked due to too many failed attempts. Try again in ${Math.ceil(retryAfter / 60)} minutes.`,
      });
    }
  }

  return opts.next();
}

/**
 * Create a rate limit middleware factory for custom limits
 */
export function createRateLimitMiddleware(type: 'login' | 'api' = 'api') {
  return async (opts: Omit<RateLimitMiddlewareOptions, 'type'>) => {
    return rateLimitMiddleware({ ...opts, type });
  };
}

/**
 * Rate limit headers for API responses
 */
export function getRateLimitHeaders(result: {
  remaining: number;
  reset: number;
  retryAfter?: number;
}): Record<string, string> {
  const headers: Record<string, string> = {
    'X-RateLimit-Remaining': String(result.remaining),
    'X-RateLimit-Reset': String(result.reset),
  };

  if (result.retryAfter !== undefined) {
    headers['Retry-After'] = String(result.retryAfter);
  }

  return headers;
}
