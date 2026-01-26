/**
 * Security utilities for Ali's Investment Platform
 *
 * This module provides:
 * - Rate limiting (Upstash Redis + in-memory fallback)
 * - AES-256-GCM encryption for sensitive data
 * - Secure hashing and token generation
 * - Account lockout management
 */

// Rate limiting exports
export {
  checkRateLimit,
  recordFailedLogin,
  clearFailedLogins,
  isAccountLocked,
  loginRateLimiter,
  apiRateLimiter,
  RateLimiter,
  type RateLimitResult,
} from './rate-limiter';

// Encryption exports
export {
  encrypt,
  decrypt,
  encryptObject,
  decryptObject,
  hashSensitive,
  generateSecureToken,
  secureCompare,
  maskSensitive,
  deriveKey,
} from './encryption';
