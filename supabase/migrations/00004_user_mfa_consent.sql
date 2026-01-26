-- Migration: Add MFA and Consent columns to users table
-- Description: Support for TOTP MFA (AUTH-04) and consent tracking (SEC-06/SEC-07)

-- ============================================================================
-- ADD MFA COLUMNS
-- ============================================================================

-- Confirmed MFA secret (stored after successful TOTP verification)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mfa_secret" TEXT;

-- Pending MFA secret (temporary, during setup flow)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mfa_secret_pending" TEXT;

-- Hashed backup codes for MFA recovery (array of SHA-256 hashes)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mfa_backup_codes" TEXT[];

-- Timestamp when MFA was verified/enabled
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "mfa_verified_at" TIMESTAMP(3);

-- ============================================================================
-- ADD CONSENT TRACKING COLUMNS (SEC-06/SEC-07 PDPL/GDPR compliance)
-- ============================================================================

-- Timestamp when user accepted terms and conditions
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "consent_terms_at" TIMESTAMP(3);

-- Timestamp when user accepted privacy policy
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "consent_privacy_at" TIMESTAMP(3);

-- Marketing consent (optional)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "consent_marketing" BOOLEAN DEFAULT false;

-- Timestamp when marketing consent was given (null if not consented)
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "consent_marketing_at" TIMESTAMP(3);

-- ============================================================================
-- ADD INDEXES
-- ============================================================================

-- Index for finding users with MFA enabled
CREATE INDEX IF NOT EXISTS "users_mfa_enabled_idx" ON "users"("mfa_secret") WHERE "mfa_secret" IS NOT NULL;

-- Index for finding users with pending MFA setup
CREATE INDEX IF NOT EXISTS "users_mfa_pending_idx" ON "users"("mfa_secret_pending") WHERE "mfa_secret_pending" IS NOT NULL;

-- ============================================================================
-- UPDATE PRISMA SCHEMA COMMENT
-- ============================================================================

-- Note: After applying this migration, update prisma/schema.prisma to include:
--
-- model User {
--   // ... existing fields ...
--   mfaSecret           String?   @map("mfa_secret")
--   mfaSecretPending    String?   @map("mfa_secret_pending")
--   mfaBackupCodes      String[]  @map("mfa_backup_codes")
--   mfaVerifiedAt       DateTime? @map("mfa_verified_at")
--   consentTermsAt      DateTime? @map("consent_terms_at")
--   consentPrivacyAt    DateTime? @map("consent_privacy_at")
--   consentMarketing    Boolean   @default(false) @map("consent_marketing")
--   consentMarketingAt  DateTime? @map("consent_marketing_at")
-- }
--
-- Then run: npx prisma generate
