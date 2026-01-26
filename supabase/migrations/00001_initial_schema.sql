-- Migration: Initial Schema
-- Description: Create all Phase 1 tables for Ali's Investment Platform
-- Multi-tenant architecture with proper indexes for RLS

-- ============================================================================
-- ENUMS
-- ============================================================================

CREATE TYPE "UserRole" AS ENUM ('investor', 'admin', 'club_manager');
CREATE TYPE "UserStatus" AS ENUM ('pending_verification', 'active', 'suspended');
CREATE TYPE "TenantStatus" AS ENUM ('active', 'suspended', 'archived');
CREATE TYPE "KYCStatus" AS ENUM ('pending', 'under_review', 'approved', 'rejected', 'expired');
CREATE TYPE "DocumentType" AS ENUM ('passport', 'national_id', 'drivers_license');
CREATE TYPE "CheckStatus" AS ENUM ('pending', 'passed', 'failed', 'not_applicable');
CREATE TYPE "AuditAction" AS ENUM (
    'user_registered',
    'user_logged_in',
    'user_logged_out',
    'user_updated',
    'user_suspended',
    'user_reactivated',
    'kyc_submitted',
    'kyc_under_review',
    'kyc_approved',
    'kyc_rejected',
    'kyc_expired',
    'session_created',
    'session_revoked',
    'password_changed',
    'password_reset_requested',
    'password_reset_completed',
    'mfa_enabled',
    'mfa_disabled',
    'profile_updated'
);
CREATE TYPE "EntityType" AS ENUM ('user', 'kyc', 'session', 'profile', 'tenant');

-- ============================================================================
-- TABLES
-- ============================================================================

-- Tenants (Investment Clubs)
CREATE TABLE "tenants" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "status" "TenantStatus" NOT NULL DEFAULT 'active',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "tenants_pkey" PRIMARY KEY ("id")
);

-- Users (extends Supabase auth.users)
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "role" "UserRole" NOT NULL DEFAULT 'investor',
    "status" "UserStatus" NOT NULL DEFAULT 'pending_verification',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    "deleted_at" TIMESTAMP(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- Profiles (User profile information for KYC)
CREATE TABLE "profiles" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "first_name" TEXT,
    "last_name" TEXT,
    "date_of_birth" DATE,
    "nationality" TEXT,
    "address_line_1" TEXT,
    "address_line_2" TEXT,
    "city" TEXT,
    "state" TEXT,
    "postal_code" TEXT,
    "country" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "profiles_pkey" PRIMARY KEY ("id")
);

-- KYC Submissions
CREATE TABLE "kyc_submissions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "status" "KYCStatus" NOT NULL DEFAULT 'pending',
    "document_type" "DocumentType" NOT NULL,
    "document_url" TEXT,
    "document_quality_score" DOUBLE PRECISION,
    "proof_of_address_url" TEXT,
    "proof_of_address_quality" DOUBLE PRECISION,
    "accredited_investor_attestation" BOOLEAN NOT NULL DEFAULT false,
    "sanctions_check_status" "CheckStatus" NOT NULL DEFAULT 'pending',
    "sanctions_check_date" TIMESTAMP(3),
    "pep_check_status" "CheckStatus" NOT NULL DEFAULT 'pending',
    "pep_check_date" TIMESTAMP(3),
    "reviewer_id" UUID,
    "reviewed_at" TIMESTAMP(3),
    "rejection_reason" TEXT,
    "expires_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "kyc_submissions_pkey" PRIMARY KEY ("id")
);

-- Audit Logs (Immutable for compliance)
CREATE TABLE "audit_logs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "tenant_id" UUID NOT NULL,
    "user_id" UUID,
    "action" "AuditAction" NOT NULL,
    "entity_type" "EntityType" NOT NULL,
    "entity_id" UUID NOT NULL,
    "old_values" JSONB,
    "new_values" JSONB,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- Sessions (User session management)
CREATE TABLE "sessions" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "user_id" UUID NOT NULL,
    "tenant_id" UUID NOT NULL,
    "device_fingerprint" TEXT,
    "ip_address" TEXT,
    "user_agent" TEXT,
    "location_city" TEXT,
    "location_country" TEXT,
    "last_active_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expires_at" TIMESTAMP(3) NOT NULL,
    "revoked_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- Failed Login Attempts (Rate limiting)
CREATE TABLE "failed_login_attempts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "email_or_phone" TEXT NOT NULL,
    "ip_address" TEXT NOT NULL,
    "attempt_count" INTEGER NOT NULL DEFAULT 1,
    "locked_until" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "failed_login_attempts_pkey" PRIMARY KEY ("id")
);

-- ============================================================================
-- UNIQUE CONSTRAINTS
-- ============================================================================

CREATE UNIQUE INDEX "tenants_slug_key" ON "tenants"("slug");
CREATE UNIQUE INDEX "users_email_tenant_id_key" ON "users"("email", "tenant_id");
CREATE UNIQUE INDEX "profiles_user_id_key" ON "profiles"("user_id");
CREATE UNIQUE INDEX "failed_login_attempts_email_or_phone_ip_address_key" ON "failed_login_attempts"("email_or_phone", "ip_address");

-- ============================================================================
-- INDEXES
-- ============================================================================

-- Tenants indexes
CREATE INDEX "tenants_slug_idx" ON "tenants"("slug");
CREATE INDEX "tenants_status_idx" ON "tenants"("status");

-- Users indexes
CREATE INDEX "users_tenant_id_created_at_idx" ON "users"("tenant_id", "created_at");
CREATE INDEX "users_email_idx" ON "users"("email");
CREATE INDEX "users_status_idx" ON "users"("status");
CREATE INDEX "users_tenant_id_status_idx" ON "users"("tenant_id", "status");

-- Profiles indexes
CREATE INDEX "profiles_user_id_idx" ON "profiles"("user_id");

-- KYC Submissions indexes
CREATE INDEX "kyc_submissions_tenant_id_created_at_idx" ON "kyc_submissions"("tenant_id", "created_at");
CREATE INDEX "kyc_submissions_user_id_tenant_id_idx" ON "kyc_submissions"("user_id", "tenant_id");
CREATE INDEX "kyc_submissions_status_idx" ON "kyc_submissions"("status");
CREATE INDEX "kyc_submissions_tenant_id_status_idx" ON "kyc_submissions"("tenant_id", "status");

-- Audit Logs indexes
CREATE INDEX "audit_logs_tenant_id_created_at_idx" ON "audit_logs"("tenant_id", "created_at");
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs"("user_id");
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");

-- Sessions indexes
CREATE INDEX "sessions_tenant_id_created_at_idx" ON "sessions"("tenant_id", "created_at");
CREATE INDEX "sessions_user_id_tenant_id_idx" ON "sessions"("user_id", "tenant_id");
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- Failed Login Attempts indexes
CREATE INDEX "failed_login_attempts_email_or_phone_idx" ON "failed_login_attempts"("email_or_phone");
CREATE INDEX "failed_login_attempts_ip_address_idx" ON "failed_login_attempts"("ip_address");
CREATE INDEX "failed_login_attempts_locked_until_idx" ON "failed_login_attempts"("locked_until");

-- ============================================================================
-- FOREIGN KEYS
-- ============================================================================

ALTER TABLE "users" ADD CONSTRAINT "users_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "profiles" ADD CONSTRAINT "profiles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "kyc_submissions" ADD CONSTRAINT "kyc_submissions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "kyc_submissions" ADD CONSTRAINT "kyc_submissions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "kyc_submissions" ADD CONSTRAINT "kyc_submissions_reviewer_id_fkey" FOREIGN KEY ("reviewer_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "tenants"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ============================================================================
-- TRIGGERS FOR updated_at
-- ============================================================================

CREATE OR REPLACE FUNCTION trigger_set_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = CURRENT_TIMESTAMP;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_timestamp_tenants
    BEFORE UPDATE ON tenants
    FOR EACH ROW
    EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp_users
    BEFORE UPDATE ON users
    FOR EACH ROW
    EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp_profiles
    BEFORE UPDATE ON profiles
    FOR EACH ROW
    EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp_kyc_submissions
    BEFORE UPDATE ON kyc_submissions
    FOR EACH ROW
    EXECUTE FUNCTION trigger_set_timestamp();

CREATE TRIGGER set_timestamp_failed_login_attempts
    BEFORE UPDATE ON failed_login_attempts
    FOR EACH ROW
    EXECUTE FUNCTION trigger_set_timestamp();
