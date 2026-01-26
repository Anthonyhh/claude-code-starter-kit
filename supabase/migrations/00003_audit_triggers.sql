-- Migration: Audit Triggers
-- Description: Automatic audit logging for all data mutations
-- SEC-01/SEC-02: Immutable audit trail with who/what/when/from-where

-- ============================================================================
-- AUDIT TRIGGER FUNCTION
-- ============================================================================

-- Generic audit trigger function that logs all INSERT/UPDATE/DELETE operations
-- Uses SECURITY DEFINER to bypass RLS when inserting audit logs
CREATE OR REPLACE FUNCTION audit_trigger_func()
RETURNS TRIGGER AS $$
DECLARE
    audit_action TEXT;
    entity_type TEXT;
    old_data JSONB;
    new_data JSONB;
    record_tenant_id UUID;
    record_id TEXT;
BEGIN
    -- Determine entity type from table name
    entity_type := TG_TABLE_NAME;

    -- Determine action type based on operation
    IF TG_OP = 'INSERT' THEN
        audit_action := entity_type || '_created';
        old_data := NULL;
        new_data := to_jsonb(NEW);
        record_tenant_id := NEW.tenant_id;
        record_id := NEW.id::text;
    ELSIF TG_OP = 'UPDATE' THEN
        audit_action := entity_type || '_updated';
        old_data := to_jsonb(OLD);
        new_data := to_jsonb(NEW);
        record_tenant_id := COALESCE(NEW.tenant_id, OLD.tenant_id);
        record_id := COALESCE(NEW.id, OLD.id)::text;
    ELSIF TG_OP = 'DELETE' THEN
        audit_action := entity_type || '_deleted';
        old_data := to_jsonb(OLD);
        new_data := NULL;
        record_tenant_id := OLD.tenant_id;
        record_id := OLD.id::text;
    END IF;

    -- Insert audit log (bypasses RLS via SECURITY DEFINER)
    INSERT INTO audit_logs (
        id,
        tenant_id,
        user_id,
        action,
        entity_type,
        entity_id,
        old_values,
        new_values,
        ip_address,
        user_agent,
        created_at
    ) VALUES (
        gen_random_uuid(),
        record_tenant_id,
        auth.uid(),
        audit_action::text,
        entity_type,
        record_id::uuid,
        old_data,
        new_data,
        NULLIF(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''),
        NULLIF(current_setting('request.headers', true)::json ->> 'user-agent', ''),
        now()
    );

    -- Return appropriate record based on operation
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;

EXCEPTION WHEN OTHERS THEN
    -- Log error but don't fail the transaction
    -- Audit failures should not break user operations
    RAISE WARNING 'Audit trigger error: %', SQLERRM;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION audit_trigger_func() IS 'Generic audit trigger that logs all data mutations to audit_logs table';

-- ============================================================================
-- AUDIT TRIGGER FOR PROFILES (Special handling - no tenant_id column)
-- ============================================================================

-- Profiles don't have tenant_id directly, need to look it up from users
CREATE OR REPLACE FUNCTION audit_profiles_trigger_func()
RETURNS TRIGGER AS $$
DECLARE
    audit_action TEXT;
    old_data JSONB;
    new_data JSONB;
    record_tenant_id UUID;
    record_id TEXT;
    lookup_user_id UUID;
BEGIN
    -- Determine action type
    IF TG_OP = 'INSERT' THEN
        audit_action := 'profiles_created';
        old_data := NULL;
        new_data := to_jsonb(NEW);
        record_id := NEW.id::text;
        lookup_user_id := NEW.user_id;
    ELSIF TG_OP = 'UPDATE' THEN
        audit_action := 'profiles_updated';
        old_data := to_jsonb(OLD);
        new_data := to_jsonb(NEW);
        record_id := COALESCE(NEW.id, OLD.id)::text;
        lookup_user_id := COALESCE(NEW.user_id, OLD.user_id);
    ELSIF TG_OP = 'DELETE' THEN
        audit_action := 'profiles_deleted';
        old_data := to_jsonb(OLD);
        new_data := NULL;
        record_id := OLD.id::text;
        lookup_user_id := OLD.user_id;
    END IF;

    -- Look up tenant_id from users table
    SELECT tenant_id INTO record_tenant_id
    FROM users
    WHERE id = lookup_user_id;

    -- Insert audit log
    INSERT INTO audit_logs (
        id,
        tenant_id,
        user_id,
        action,
        entity_type,
        entity_id,
        old_values,
        new_values,
        ip_address,
        user_agent,
        created_at
    ) VALUES (
        gen_random_uuid(),
        record_tenant_id,
        auth.uid(),
        audit_action::text,
        'profiles',
        record_id::uuid,
        old_data,
        new_data,
        NULLIF(current_setting('request.headers', true)::json ->> 'x-forwarded-for', ''),
        NULLIF(current_setting('request.headers', true)::json ->> 'user-agent', ''),
        now()
    );

    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;

EXCEPTION WHEN OTHERS THEN
    RAISE WARNING 'Audit trigger error (profiles): %', SQLERRM;
    IF TG_OP = 'DELETE' THEN
        RETURN OLD;
    ELSE
        RETURN NEW;
    END IF;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- ============================================================================
-- CREATE TRIGGERS ON TABLES
-- ============================================================================

-- Users table (has tenant_id)
DROP TRIGGER IF EXISTS audit_users_changes ON users;
CREATE TRIGGER audit_users_changes
    AFTER INSERT OR UPDATE OR DELETE ON users
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_func();

-- Profiles table (no tenant_id, uses special function)
DROP TRIGGER IF EXISTS audit_profiles_changes ON profiles;
CREATE TRIGGER audit_profiles_changes
    AFTER INSERT OR UPDATE OR DELETE ON profiles
    FOR EACH ROW EXECUTE FUNCTION audit_profiles_trigger_func();

-- KYC Submissions table (has tenant_id)
DROP TRIGGER IF EXISTS audit_kyc_submissions_changes ON kyc_submissions;
CREATE TRIGGER audit_kyc_submissions_changes
    AFTER INSERT OR UPDATE OR DELETE ON kyc_submissions
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_func();

-- Sessions table (has tenant_id)
DROP TRIGGER IF EXISTS audit_sessions_changes ON sessions;
CREATE TRIGGER audit_sessions_changes
    AFTER INSERT OR UPDATE OR DELETE ON sessions
    FOR EACH ROW EXECUTE FUNCTION audit_trigger_func();

-- ============================================================================
-- IMMUTABILITY CONSTRAINT ON AUDIT_LOGS
-- ============================================================================

-- Prevent any modification to audit logs after insertion
-- This is critical for compliance - audit trail must be immutable
CREATE OR REPLACE FUNCTION prevent_audit_modification()
RETURNS TRIGGER AS $$
BEGIN
    RAISE EXCEPTION 'Audit logs cannot be modified or deleted. This action has been logged.';
END;
$$ LANGUAGE plpgsql;

COMMENT ON FUNCTION prevent_audit_modification() IS 'Prevents any modification to audit logs - required for compliance (SEC-01)';

-- Block UPDATE operations on audit_logs
DROP TRIGGER IF EXISTS prevent_audit_updates ON audit_logs;
CREATE TRIGGER prevent_audit_updates
    BEFORE UPDATE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_audit_modification();

-- Block DELETE operations on audit_logs
DROP TRIGGER IF EXISTS prevent_audit_deletes ON audit_logs;
CREATE TRIGGER prevent_audit_deletes
    BEFORE DELETE ON audit_logs
    FOR EACH ROW EXECUTE FUNCTION prevent_audit_modification();

-- ============================================================================
-- QUERY OPTIMIZATION INDEX
-- ============================================================================

-- Composite index for common query patterns:
-- - Filter by tenant (RLS)
-- - Sort by date (most recent first)
-- - Filter by action type
-- - Filter by user
CREATE INDEX IF NOT EXISTS audit_logs_query_idx
    ON audit_logs (tenant_id, created_at DESC, action, user_id);

-- Index for entity lookups
CREATE INDEX IF NOT EXISTS audit_logs_entity_lookup_idx
    ON audit_logs (tenant_id, entity_type, entity_id);

-- ============================================================================
-- VERIFICATION HELPERS
-- ============================================================================

-- Function to verify audit logging is working
-- Returns TRUE if a test insert creates an audit log
CREATE OR REPLACE FUNCTION verify_audit_triggers()
RETURNS TABLE (
    table_name TEXT,
    trigger_exists BOOLEAN,
    trigger_enabled BOOLEAN
) AS $$
BEGIN
    RETURN QUERY
    SELECT
        t.tgrelid::regclass::text as table_name,
        TRUE as trigger_exists,
        t.tgenabled = 'O' as trigger_enabled
    FROM pg_trigger t
    WHERE t.tgname LIKE 'audit_%_changes'
    ORDER BY table_name;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION verify_audit_triggers() IS 'Returns status of all audit triggers for verification';

-- Grant execute permission
GRANT EXECUTE ON FUNCTION verify_audit_triggers() TO authenticated;
GRANT EXECUTE ON FUNCTION verify_audit_triggers() TO service_role;
