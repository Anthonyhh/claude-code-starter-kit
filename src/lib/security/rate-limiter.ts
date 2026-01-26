import { Ratelimit } from '@upstash/ratelimit';
import { Redis } from '@upstash/redis';
import { createClient } from '@/lib/supabase/server';

// Use environment variable to determine if Redis is available
const redis =
  process.env.UPSTASH_REDIS_REST_URL && process.env.UPSTASH_REDIS_REST_TOKEN
    ? new Redis({
        url: process.env.UPSTASH_REDIS_REST_URL,
        token: process.env.UPSTASH_REDIS_REST_TOKEN,
      })
    : null;

// In-memory fallback for development
const inMemoryStore = new Map<string, { count: number; resetAt: number }>();

/**
 * Rate limiter for login attempts
 * 5 attempts per 15 minutes, then lockout
 */
export const loginRateLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(5, '15 m'),
      analytics: true,
      prefix: 'ratelimit:login',
    })
  : null;

/**
 * Rate limiter for general API endpoints
 * 100 requests per minute
 */
export const apiRateLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(100, '1 m'),
      analytics: true,
      prefix: 'ratelimit:api',
    })
  : null;

/**
 * Rate limiter for password reset requests
 * 3 attempts per hour to prevent abuse
 */
export const passwordResetRateLimiter = redis
  ? new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(3, '1 h'),
      analytics: true,
      prefix: 'ratelimit:password-reset',
    })
  : null;

/**
 * Rate limit check result
 */
export interface RateLimitResult {
  success: boolean;
  remaining: number;
  reset: number;
  retryAfter?: number;
}

/**
 * Check rate limit (with in-memory fallback)
 */
export async function checkRateLimit(
  identifier: string,
  type: 'login' | 'api' | 'password-reset'
): Promise<RateLimitResult> {
  const limiterMap = {
    login: loginRateLimiter,
    api: apiRateLimiter,
    'password-reset': passwordResetRateLimiter,
  };
  const limitMap = {
    login: 5,
    api: 100,
    'password-reset': 3,
  };
  const windowMsMap = {
    login: 15 * 60 * 1000,
    api: 60 * 1000,
    'password-reset': 60 * 60 * 1000,
  };

  const limiter = limiterMap[type];
  const limit = limitMap[type];
  const windowMs = windowMsMap[type];

  if (limiter) {
    const result = await limiter.limit(identifier);
    const base = {
      success: result.success,
      remaining: result.remaining,
      reset: result.reset,
    };
    if (result.success) {
      return base;
    }
    return {
      ...base,
      retryAfter: Math.ceil((result.reset - Date.now()) / 1000),
    };
  }

  // In-memory fallback for development
  const key = `${type}:${identifier}`;
  const now = Date.now();
  const entry = inMemoryStore.get(key);

  if (!entry || entry.resetAt < now) {
    inMemoryStore.set(key, { count: 1, resetAt: now + windowMs });
    return { success: true, remaining: limit - 1, reset: now + windowMs };
  }

  if (entry.count >= limit) {
    return {
      success: false,
      remaining: 0,
      reset: entry.resetAt,
      retryAfter: Math.ceil((entry.resetAt - now) / 1000),
    };
  }

  entry.count++;
  return { success: true, remaining: limit - entry.count, reset: entry.resetAt };
}

/**
 * Record failed login attempt (for account lockout)
 * Uses the failed_login_attempts table in Supabase
 */
export async function recordFailedLogin(
  emailOrPhone: string,
  ipAddress: string | null
): Promise<{ locked: boolean; lockedUntil?: Date; attemptCount: number }> {
  const supabase = await createClient();
  const now = new Date();

  // Check current state
  const { data: existing } = await supabase
    .from('failed_login_attempts')
    .select('*')
    .eq('email_or_phone', emailOrPhone)
    .maybeSingle();

  // If currently locked, return locked status
  if (existing?.locked_until && new Date(existing.locked_until) > now) {
    return {
      locked: true,
      lockedUntil: new Date(existing.locked_until),
      attemptCount: existing.attempt_count,
    };
  }

  const attemptCount = (existing?.attempt_count || 0) + 1;
  const locked = attemptCount >= 5;
  const lockedUntil = locked
    ? new Date(now.getTime() + 30 * 60 * 1000) // 30-minute lockout
    : null;

  // Upsert the failed login attempt
  await supabase.from('failed_login_attempts').upsert(
    {
      email_or_phone: emailOrPhone,
      ip_address: ipAddress,
      attempt_count: attemptCount,
      locked_until: lockedUntil?.toISOString() || null,
      last_attempt_at: now.toISOString(),
    },
    {
      onConflict: 'email_or_phone',
    }
  );

  if (lockedUntil) {
    return { locked, lockedUntil, attemptCount };
  }
  return { locked, attemptCount };
}

/**
 * Check if an account is locked
 */
export async function isAccountLocked(
  emailOrPhone: string
): Promise<{ locked: boolean; lockedUntil?: Date }> {
  const supabase = await createClient();
  const now = new Date();

  const { data } = await supabase
    .from('failed_login_attempts')
    .select('locked_until')
    .eq('email_or_phone', emailOrPhone)
    .maybeSingle();

  if (data?.locked_until && new Date(data.locked_until) > now) {
    return { locked: true, lockedUntil: new Date(data.locked_until) };
  }

  return { locked: false };
}

/**
 * Clear failed login attempts on successful login
 */
export async function clearFailedLogins(emailOrPhone: string): Promise<void> {
  const supabase = await createClient();

  await supabase
    .from('failed_login_attempts')
    .delete()
    .eq('email_or_phone', emailOrPhone);
}

/**
 * RateLimiter class for more advanced use cases
 */
export class RateLimiter {
  private identifier: string;
  private type: 'login' | 'api' | 'password-reset';

  constructor(identifier: string, type: 'login' | 'api' | 'password-reset' = 'api') {
    this.identifier = identifier;
    this.type = type;
  }

  async check(): Promise<RateLimitResult> {
    return checkRateLimit(this.identifier, this.type);
  }

  async checkOrThrow(): Promise<RateLimitResult> {
    const result = await this.check();
    if (!result.success) {
      throw new Error(
        `Rate limit exceeded. Try again in ${result.retryAfter} seconds.`
      );
    }
    return result;
  }
}
