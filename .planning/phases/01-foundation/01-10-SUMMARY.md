---
phase: 01-foundation
plan: 10
subsystem: kyc
tags: [kyc, attestation, expiry, cron, supabase-edge-functions, saudi-cma]

# Dependency graph
requires:
  - phase: 01-07
    provides: KYC document upload infrastructure
  - phase: 01-02
    provides: Audit logging for compliance tracking
provides:
  - Accredited investor attestation flow (KYC-09)
  - KYC expiry management with 12-month validity (KYC-10)
  - Automated expiry notifications via cron job
  - Re-verification workflow for expired KYC
affects: [02-investment, 03-compliance-reporting]

# Tech tracking
tech-stack:
  added:
    - Supabase Edge Functions (Deno)
  patterns:
    - Multi-step wizard forms with validation
    - Electronic signature capture with timestamps
    - Cron job for scheduled background tasks
    - Email notification templates

key-files:
  created:
    - src/lib/kyc/attestation.ts
    - src/lib/kyc/expiry.ts
    - supabase/functions/check-kyc-expiry/index.ts
    - src/app/(dashboard)/kyc/attest/page.tsx
  modified:
    - src/lib/kyc/types.ts
    - src/lib/kyc/index.ts
    - src/server/trpc/routers/kyc.ts
    - prisma/schema.prisma

key-decisions:
  - "Saudi CMA criteria for accredited investor: income (SAR 600k+), net worth (SAR 1M+), or professional"
  - "Electronic signature via typed name with timestamp"
  - "12-month KYC validity period per Saudi CMA"
  - "30-day warning period with weekly reminder emails (max 4)"
  - "Edge Function for daily cron job to process expirations"

patterns-established:
  - "Multi-step attestation wizard with criteria selection, acknowledgments, and signature"
  - "KYC expiry checking on login and before investment actions"
  - "Re-verification workflow that allows starting new KYC submission"

# Metrics
duration: 12min
completed: 2026-01-26
---

# Phase 01 Plan 10: Accredited Investor Attestation and KYC Expiry Summary

**Saudi CMA-compliant accredited investor attestation with income/net worth/professional criteria, 12-month KYC expiry, and automated warning notifications via Edge Function cron job**

## Performance

- **Duration:** 12 min
- **Started:** 2026-01-26T10:41:40Z
- **Completed:** 2026-01-26T10:53:48Z
- **Tasks:** 2
- **Files modified:** 8

## Accomplishments

- Accredited investor attestation form with three qualification paths (income, net worth, professional)
- Electronic signature capture with timestamp and IP tracking for compliance
- KYC expiry management with 12-month validity period
- Automated warning notifications at 30, 23, 16, and 9 days before expiry
- Supabase Edge Function for daily cron job processing
- Re-verification workflow for users with expired KYC

## Task Commits

Each task was committed atomically:

1. **Task 1: Create accredited investor attestation** - `e0adfab` (feat)
2. **Task 2: Create KYC expiry management** - `6e45ccf` (feat)

## Files Created/Modified

- `src/lib/kyc/attestation.ts` - Saudi CMA criteria validation and acknowledgments
- `src/lib/kyc/expiry.ts` - Expiry checking, warning logic, and email content generation
- `supabase/functions/check-kyc-expiry/index.ts` - Daily cron Edge Function
- `src/app/(dashboard)/kyc/attest/page.tsx` - Multi-step attestation wizard UI
- `src/lib/kyc/types.ts` - DetailedAttestationSchema for form validation
- `src/lib/kyc/index.ts` - Barrel exports for attestation and expiry modules
- `src/server/trpc/routers/kyc.ts` - Attestation and expiry status endpoints
- `prisma/schema.prisma` - Attestation and expiry tracking fields

## Decisions Made

- **Saudi CMA accredited investor criteria:** Three qualification paths following CMA regulations - annual income of SAR 600,000+, net worth of SAR 1,000,000+ (excluding primary residence), or 3+ years financial industry experience
- **Electronic signature approach:** Typed full legal name with timestamp capture - legally valid and simpler than canvas-based signatures
- **Warning notification schedule:** 30-day warning period with 7-day intervals (max 4 warnings) balances user awareness without spam
- **Edge Function for cron:** Supabase Edge Functions provide serverless execution with built-in cron scheduling support

## Deviations from Plan

None - plan executed exactly as written.

## User Setup Required

### Edge Function Deployment

The KYC expiry cron job requires Edge Function deployment:

```bash
# Deploy the edge function
supabase functions deploy check-kyc-expiry

# Set up cron schedule (in Supabase dashboard or via SQL)
select cron.schedule(
  'check-kyc-expiry-daily',
  '0 0 * * *',
  $$
  select
    net.http_post(
      url:='https://[project-ref].supabase.co/functions/v1/check-kyc-expiry',
      headers:='{"Authorization": "Bearer [service-role-key]"}'::jsonb
    );
  $$
);
```

### Environment Variables

Add to Supabase Edge Function secrets:
- `RESEND_API_KEY` - For sending notification emails
- `NOTIFICATION_FROM_EMAIL` - Sender email address
- `APP_URL` - Application URL for links in emails

## Next Phase Readiness

- KYC attestation and expiry management complete
- Ready for investment flow implementation in Phase 2
- Admin review queue from 01-09 integrates with attestation
- Re-verification workflow enables continuous compliance

---
*Phase: 01-foundation*
*Completed: 2026-01-26*
