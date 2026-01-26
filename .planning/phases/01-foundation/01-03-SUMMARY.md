---
phase: 01-foundation
plan: 03
subsystem: auth, user-management
tags: [next.js, typescript, supabase, trpc, mfa, totp, otp, registration]

# Dependency graph
requires: [01-01]
provides:
  - User registration flow (email/phone + password)
  - OTP verification (email/SMS)
  - MFA setup with TOTP and backup codes
  - Auth tRPC router with all registration procedures
  - Password breach checking via HaveIBeenPwned
  - Consent tracking for PDPL/GDPR compliance
affects: [kyc, dashboard, login]

# Tech tracking
tech-stack:
  added: [otplib@12, qrcode@1]
  patterns: [tRPC procedures, Supabase Admin API, TOTP MFA, k-anonymity password check]

key-files:
  created:
    - src/app/(auth)/layout.tsx
    - src/app/(auth)/register/page.tsx
    - src/app/(auth)/verify-otp/page.tsx
    - src/app/(auth)/setup-mfa/page.tsx
    - src/app/api/auth/callback/route.ts
    - src/server/trpc/routers/auth.ts
    - supabase/migrations/00004_user_mfa_consent.sql
  modified:
    - prisma/schema.prisma
    - src/server/trpc/routers/index.ts

key-decisions:
  - "Used Supabase Admin API for user creation (bypasses email verification)"
  - "OTP via Supabase signInWithOtp for email/SMS delivery"
  - "TOTP with otplib - industry standard, 30s window, ±1 step tolerance"
  - "Backup codes hashed with SHA-256 before storage"
  - "Suspense boundary required for useSearchParams in Next.js 15"

patterns-established:
  - "Registration flow: Form → OTP → MFA → Dashboard"
  - "Session storage for cross-page state (pendingVerification, pendingMFA)"
  - "tRPC public procedures for auth (no session required)"
  - "Consent tracking: timestamps stored at registration time"

# Metrics
duration: 12min
completed: 2026-01-26
---

# Phase 1 Plan 03: User Registration Flow with OTP and MFA Summary

**Complete registration flow with email/phone signup, OTP verification, mandatory MFA setup via TOTP, and backup codes - meeting AUTH-01 through AUTH-04**

## Performance

- **Duration:** 12 min
- **Started:** 2026-01-26 (interrupted by system shutdown)
- **Completed:** 2026-01-26
- **Tasks:** 3
- **Files created:** 7
- **Files modified:** 2

## Accomplishments

- Registration form with email/phone toggle and real-time password strength indicator
- Password breach checking via HaveIBeenPwned API using k-anonymity (only first 5 chars of SHA1 sent)
- OTP verification page with 6-digit code entry, auto-advance, paste support, and resend functionality
- MFA setup page with QR code display, manual secret entry fallback, and TOTP verification
- Backup codes generated (10 codes), hashed before storage, shown once to user
- Auth tRPC router with 6 procedures: validatePassword, register, resendOTP, verifyOTP, setupMFA, confirmMFA
- Database schema updated with MFA fields (mfaSecret, mfaBackupCodes, mfaVerifiedAt)
- Consent tracking columns added for PDPL/GDPR compliance (SEC-06/SEC-07)

## Task Commits

Tasks 1 and 2 were committed in previous session, Task 3 committed after system recovery:

1. **Task 1: Password validation with breach check** - `ae4cf4c` (feat)
2. **Task 2: OTP and MFA utilities** - `f83e658` (feat)
3. **Task 3: Registration flow with tRPC and UI** - `333b0a5` (feat)

## Files Created/Modified

### Auth UI Pages
- `src/app/(auth)/layout.tsx` - Centered card layout with DICPOS branding
- `src/app/(auth)/register/page.tsx` - Registration form with email/phone, password strength, consent checkboxes
- `src/app/(auth)/verify-otp/page.tsx` - 6-digit OTP input with auto-advance and resend
- `src/app/(auth)/setup-mfa/page.tsx` - QR code display, TOTP verification, backup codes

### API Routes
- `src/app/api/auth/callback/route.ts` - Handles OAuth and OTP magic link callbacks

### tRPC Router
- `src/server/trpc/routers/auth.ts` - All auth procedures (register, verify, MFA)
- `src/server/trpc/routers/index.ts` - Added auth router to app router

### Database
- `prisma/schema.prisma` - Added MFA and consent fields to User model
- `supabase/migrations/00004_user_mfa_consent.sql` - Migration for MFA and consent columns

## Decisions Made

1. **Supabase Admin API** - Used admin.createUser instead of signUp to bypass email verification (we use our own OTP flow)
2. **Session storage for state** - pendingVerification and pendingMFA stored in sessionStorage for cross-page navigation
3. **k-anonymity for breach check** - Only first 5 chars of password SHA1 sent to HIBP, protecting password privacy
4. **Suspense boundary** - Next.js 15 requires useSearchParams wrapped in Suspense for static generation

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Type Error] Supabase createUser type mismatch**
- **Found during:** Build verification
- **Issue:** email/phone could be undefined but Supabase expects string
- **Fix:** Used spread operator to only include fields when defined
- **Files modified:** src/server/trpc/routers/auth.ts
- **Verification:** Build passes
- **Committed in:** 333b0a5

**2. [Rule 1 - Runtime Error] useSearchParams without Suspense**
- **Found during:** Build verification (static generation)
- **Issue:** Next.js 15 requires useSearchParams in Suspense boundary
- **Fix:** Created RegisterForm component, wrapped in Suspense in RegisterPage export
- **Files modified:** src/app/(auth)/register/page.tsx
- **Verification:** Build passes, static pages generate
- **Committed in:** 333b0a5

---

**Total deviations:** 2 auto-fixed (both type/runtime errors)
**Impact on plan:** No scope creep. All fixes necessary for functionality.

## Requirements Coverage

| Requirement | Status | Implementation |
|-------------|--------|----------------|
| AUTH-01: Email/phone registration | ✅ | Register form with toggle |
| AUTH-02: OTP within 30 seconds | ✅ | Supabase handles delivery |
| AUTH-03: Breach-checked passwords | ✅ | HaveIBeenPwned API integration |
| AUTH-04: Mandatory MFA | ✅ | TOTP setup required before activation |
| SEC-06: Terms consent | ✅ | consent_terms_at timestamp |
| SEC-07: Privacy consent | ✅ | consent_privacy_at timestamp |

## Next Phase Readiness

**Ready for:**
- Plan 05: Login flow with MFA verification
- Plan 06: Password reset flow
- Plan 07: KYC submission

**Dependencies resolved:**
- Auth tRPC router available for login procedures
- MFA verification utilities ready for login flow
- User status transitions defined (pending_verification → active)

---
*Phase: 01-foundation*
*Completed: 2026-01-26*
