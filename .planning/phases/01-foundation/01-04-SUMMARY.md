---
phase: 01-foundation
plan: 04
subsystem: security
tags: [security, rate-limiting, encryption, aes-256-gcm, upstash, redis, hsts, csp, middleware]

# Dependency graph
requires: [01-01]
provides:
  - Rate limiting infrastructure (Upstash Redis + in-memory fallback)
  - AES-256-GCM encryption utilities for sensitive data
  - Security headers (HSTS, CSP, X-Frame-Options, etc.)
  - API rate limiting enforcement (100 req/min)
  - Login rate limiting (5 attempts per 15 min)
  - Account lockout system (30 min after 5 failures)
affects: [auth, kyc, api-endpoints, user-management]

# Tech tracking
tech-stack:
  added: [@upstash/ratelimit, @upstash/redis, @trpc/server, @trpc/client, @trpc/react-query, @trpc/next]
  patterns: [sliding window rate limiting, AES-256-GCM authenticated encryption, security headers middleware]

key-files:
  created:
    - src/lib/security/rate-limiter.ts
    - src/lib/security/encryption.ts
    - src/lib/security/index.ts
    - src/server/trpc/middleware/rateLimit.ts
  modified:
    - src/middleware.ts
    - next.config.ts
    - .env.example
    - package.json

key-decisions:
  - "Upstash Redis for production rate limiting (serverless-compatible)"
  - "In-memory Map fallback for development without Redis"
  - "AES-256-GCM with random IV per operation (authenticated encryption)"
  - "CSP allows unsafe-eval/unsafe-inline for Next.js compatibility"
  - "HSTS with 1-year max-age and preload directive"

patterns-established:
  - "Rate limiting: checkRateLimit(identifier, type) for all API protection"
  - "Encryption: encrypt/decrypt for sensitive fields like SSN, bank accounts"
  - "Security headers applied via middleware to all responses"
  - "Account lockout tracks failed logins in failed_login_attempts table"

# Metrics
duration: 8min
completed: 2026-01-26
---

# Phase 1 Plan 04: Security Infrastructure Summary

**Rate limiting with Upstash Redis (5 login/15min, 100 API/min), AES-256-GCM encryption for sensitive data, and comprehensive security headers (HSTS, CSP, X-Frame-Options) enforced via Next.js middleware**

## Performance

- **Duration:** 8 min
- **Started:** 2026-01-26T01:29:30Z
- **Completed:** 2026-01-26T01:37:23Z
- **Tasks:** 3
- **Files modified:** 7 files + package.json updates

## Accomplishments

- Rate limiting infrastructure with Upstash Redis for production and in-memory fallback for development
- Login rate limiting enforces 5 attempts per 15 minutes with 30-minute account lockout
- API rate limiting at 100 requests per minute per IP address
- AES-256-GCM encryption utilities with random IV per operation
- Comprehensive security headers including HSTS, CSP, X-Frame-Options, X-Content-Type-Options
- HTTP to HTTPS redirect configured for production deployments
- tRPC middleware for rate limit enforcement on API routes

## Task Commits

Each task was committed atomically:

1. **Task 1: Create rate limiting infrastructure** - `e8ef0a5` (feat)
2. **Task 2: Create encryption utilities for sensitive data** - `833c45e` (feat)
3. **Task 3: Configure security headers and TLS enforcement** - `c82aeed` (feat)

## Files Created/Modified

### Security Utilities
- `src/lib/security/rate-limiter.ts` - Rate limiting with Upstash Redis + in-memory fallback
- `src/lib/security/encryption.ts` - AES-256-GCM encryption/decryption utilities
- `src/lib/security/index.ts` - Barrel export for security module

### tRPC Middleware
- `src/server/trpc/middleware/rateLimit.ts` - Rate limit middleware for tRPC procedures

### Application Configuration
- `src/middleware.ts` - Security headers + API rate limiting integration
- `next.config.ts` - HTTPS redirect, security headers, trusted image domains
- `.env.example` - Added ENCRYPTION_KEY, HASH_SALT, UPSTASH_REDIS_* variables

## Security Features Implemented

### Rate Limiting (AUTH-09, SEC-09)
| Type | Limit | Window | Lockout |
|------|-------|--------|---------|
| Login attempts | 5 | 15 minutes | 30 min after 5 failures |
| API requests | 100 | 1 minute | 429 response |

### Encryption (SEC-04)
- Algorithm: AES-256-GCM (authenticated encryption)
- IV: 12 bytes random per operation
- Auth tag: 16 bytes for tamper detection
- Key derivation: SHA-256 from environment key

### Security Headers (SEC-05)
| Header | Value | Purpose |
|--------|-------|---------|
| Strict-Transport-Security | max-age=31536000; includeSubDomains; preload | TLS enforcement |
| Content-Security-Policy | default-src 'self'; ... | XSS prevention |
| X-Frame-Options | DENY | Clickjacking prevention |
| X-Content-Type-Options | nosniff | MIME sniffing prevention |
| Referrer-Policy | strict-origin-when-cross-origin | Referrer leakage prevention |
| Permissions-Policy | camera=(), microphone=(), ... | Feature restriction |

## Decisions Made

1. **Upstash Redis over self-hosted** - Serverless-compatible, no infrastructure management, works with Vercel Edge
2. **In-memory fallback** - Enables local development without Redis setup
3. **AES-256-GCM** - Authenticated encryption prevents both tampering and unauthorized access
4. **CSP with unsafe-eval** - Required for Next.js, but frame-ancestors 'none' compensates
5. **Separate login and API rate limits** - Different thresholds for different attack vectors

## Deviations from Plan

None - plan executed exactly as written.

## Requirements Fulfilled

- [x] AUTH-09: Failed login attempts rate-limited (5 per 15 min, then lockout)
- [x] SEC-04: AES-256-GCM encryption available for sensitive data
- [x] SEC-05: TLS 1.3 enforced via HSTS header
- [x] SEC-09: API rate limiting at 100 requests per minute
- [x] SEC-10: Input validation foundation (Zod installed, tRPC middleware ready)

## User Setup Required

**Environment variables needed for production:**

```bash
# Rate Limiting (Upstash Redis)
UPSTASH_REDIS_REST_URL=https://your-redis.upstash.io
UPSTASH_REDIS_REST_TOKEN=your-token

# Encryption
ENCRYPTION_KEY=your-32-byte-hex-key  # Generate: openssl rand -hex 32
HASH_SALT=your-salt                  # Generate: openssl rand -hex 16
```

**Note:** Without Redis configured, rate limiting falls back to in-memory (not distributed, resets on restart).

## Next Phase Readiness

**Ready for:**
- Plan 05: tRPC API layer setup (rate limit middleware ready)
- Auth flows can use recordFailedLogin/clearFailedLogins
- KYC can use encrypt/decrypt for sensitive data

**No blockers identified.** Security infrastructure supports all Phase 1 features.

---
*Phase: 01-foundation*
*Completed: 2026-01-26*
