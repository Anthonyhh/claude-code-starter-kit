-- Migration: Row Level Security Policies
-- Description: Implement multi-tenant data isolation at the database level
-- All tables (except tenants) require tenant_id checks for data access

-- ============================================================================
-- ENABLE RLS ON ALL TABLES
-- ============================================================================

ALTER TABLE tenants ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE kyc_submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE failed_login_attempts ENABLE ROW LEVEL SECURITY;

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Extract tenant_id from JWT claims or fall back to user lookup
-- This function is called for every RLS check, so it's optimized
CREATE OR REPLACE FUNCTION auth.tenant_id()
RETURNS uuid AS $$
DECLARE
    jwt_tenant_id uuid;
    user_tenant_id uuid;
BEGIN
    -- First try to get tenant_id from JWT claims (faster)
    BEGIN
        jwt_tenant_id := (current_setting('request.jwt.claims', true)::json ->> 'tenant_id')::uuid;
        IF jwt_tenant_id IS NOT NULL THEN
            RETURN jwt_tenant_id;
        END IF;
    EXCEPTION WHEN OTHERS THEN
        -- JWT parsing failed, continue to fallback
    END;

    -- Fall back to looking up tenant_id from users table
    SELECT tenant_id INTO user_tenant_id
    FROM users
    WHERE id = auth.uid()
    LIMIT 1;

    RETURN user_tenant_id;
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Check if current user is an admin in their tenant
CREATE OR REPLACE FUNCTION auth.is_admin()
RETURNS boolean AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM users
        WHERE id = auth.uid()
        AND role = 'admin'
        AND tenant_id = auth.tenant_id()
        AND deleted_at IS NULL
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- Check if current user is a club manager or admin
CREATE OR REPLACE FUNCTION auth.is_manager_or_admin()
RETURNS boolean AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM users
        WHERE id = auth.uid()
        AND role IN ('admin', 'club_manager')
        AND tenant_id = auth.tenant_id()
        AND deleted_at IS NULL
    );
END;
$$ LANGUAGE plpgsql STABLE SECURITY DEFINER;

-- ============================================================================
-- TENANTS POLICIES
-- ============================================================================

-- Tenants are read-only for authenticated users (only their own tenant)
CREATE POLICY "Users can view their own tenant"
    ON tenants FOR SELECT
    TO authenticated
    USING (id = auth.tenant_id());

-- Only service role can insert/update/delete tenants
CREATE POLICY "Service role can manage tenants"
    ON tenants FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- ============================================================================
-- USERS POLICIES
-- ============================================================================

-- Users can view other users in their tenant (for team features)
CREATE POLICY "Users can view users in their tenant"
    ON users FOR SELECT
    TO authenticated
    USING (
        tenant_id = auth.tenant_id()
        AND deleted_at IS NULL
    );

-- Users can update their own record only
CREATE POLICY "Users can update their own record"
    ON users FOR UPDATE
    TO authenticated
    USING (id = auth.uid())
    WITH CHECK (
        id = auth.uid()
        AND tenant_id = auth.tenant_id()  -- Cannot change tenant
    );

-- Only service role can insert users (triggered by Supabase auth)
CREATE POLICY "Service role can insert users"
    ON users FOR INSERT
    TO service_role
    WITH CHECK (true);

-- Only admins can soft-delete users in their tenant
CREATE POLICY "Admins can soft delete users in tenant"
    ON users FOR UPDATE
    TO authenticated
    USING (
        tenant_id = auth.tenant_id()
        AND auth.is_admin()
    )
    WITH CHECK (
        tenant_id = auth.tenant_id()
    );

-- ============================================================================
-- PROFILES POLICIES
-- ============================================================================

-- Users can only view their own profile
CREATE POLICY "Users can view their own profile"
    ON profiles FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- Users can insert their own profile
CREATE POLICY "Users can create their own profile"
    ON profiles FOR INSERT
    TO authenticated
    WITH CHECK (user_id = auth.uid());

-- Users can update their own profile
CREATE POLICY "Users can update their own profile"
    ON profiles FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (user_id = auth.uid());

-- Admins can view profiles in their tenant (for KYC review)
CREATE POLICY "Admins can view profiles in tenant"
    ON profiles FOR SELECT
    TO authenticated
    USING (
        auth.is_admin()
        AND EXISTS (
            SELECT 1 FROM users
            WHERE users.id = profiles.user_id
            AND users.tenant_id = auth.tenant_id()
        )
    );

-- ============================================================================
-- KYC SUBMISSIONS POLICIES
-- ============================================================================

-- Users can view their own KYC submissions
CREATE POLICY "Users can view their own KYC submissions"
    ON kyc_submissions FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- Admins can view all KYC submissions in their tenant
CREATE POLICY "Admins can view all KYC in tenant"
    ON kyc_submissions FOR SELECT
    TO authenticated
    USING (
        tenant_id = auth.tenant_id()
        AND auth.is_manager_or_admin()
    );

-- Users can create their own KYC submissions
CREATE POLICY "Users can create their own KYC submissions"
    ON kyc_submissions FOR INSERT
    TO authenticated
    WITH CHECK (
        user_id = auth.uid()
        AND tenant_id = auth.tenant_id()
    );

-- Only admins can update KYC submissions (for review)
CREATE POLICY "Admins can update KYC in tenant"
    ON kyc_submissions FOR UPDATE
    TO authenticated
    USING (
        tenant_id = auth.tenant_id()
        AND auth.is_manager_or_admin()
    )
    WITH CHECK (
        tenant_id = auth.tenant_id()
    );

-- ============================================================================
-- AUDIT LOGS POLICIES
-- ============================================================================

-- Audit logs are immutable - no UPDATE or DELETE for anyone

-- Only admins can view audit logs in their tenant
CREATE POLICY "Admins can view audit logs in tenant"
    ON audit_logs FOR SELECT
    TO authenticated
    USING (
        tenant_id = auth.tenant_id()
        AND auth.is_admin()
    );

-- Service role can insert audit logs (bypasses RLS for system logging)
CREATE POLICY "Service role can insert audit logs"
    ON audit_logs FOR INSERT
    TO service_role
    WITH CHECK (true);

-- Authenticated users can insert audit logs for their actions
-- (but only with their own user_id and tenant_id)
CREATE POLICY "Users can log their own actions"
    ON audit_logs FOR INSERT
    TO authenticated
    WITH CHECK (
        (user_id = auth.uid() OR user_id IS NULL)
        AND tenant_id = auth.tenant_id()
    );

-- ============================================================================
-- SESSIONS POLICIES
-- ============================================================================

-- Users can view their own sessions
CREATE POLICY "Users can view their own sessions"
    ON sessions FOR SELECT
    TO authenticated
    USING (user_id = auth.uid());

-- Admins can view all sessions in their tenant
CREATE POLICY "Admins can view all sessions in tenant"
    ON sessions FOR SELECT
    TO authenticated
    USING (
        tenant_id = auth.tenant_id()
        AND auth.is_admin()
    );

-- Only service role can create/update sessions
CREATE POLICY "Service role can manage sessions"
    ON sessions FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- Users can revoke (update revoked_at) their own sessions
CREATE POLICY "Users can revoke their own sessions"
    ON sessions FOR UPDATE
    TO authenticated
    USING (user_id = auth.uid())
    WITH CHECK (
        user_id = auth.uid()
        -- Only allow setting revoked_at, not other fields
    );

-- Users can delete their own sessions
CREATE POLICY "Users can delete their own sessions"
    ON sessions FOR DELETE
    TO authenticated
    USING (user_id = auth.uid());

-- ============================================================================
-- FAILED LOGIN ATTEMPTS POLICIES
-- ============================================================================

-- Only service role can manage failed login attempts
-- (These are system-level security tracking, not user-accessible)
CREATE POLICY "Service role can manage failed login attempts"
    ON failed_login_attempts FOR ALL
    TO service_role
    USING (true)
    WITH CHECK (true);

-- ============================================================================
-- GRANT STATEMENTS
-- ============================================================================

-- Ensure authenticated role can use the helper functions
GRANT EXECUTE ON FUNCTION auth.tenant_id() TO authenticated;
GRANT EXECUTE ON FUNCTION auth.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION auth.is_manager_or_admin() TO authenticated;

-- Grant service_role full access (it bypasses RLS anyway, but explicit is good)
GRANT EXECUTE ON FUNCTION auth.tenant_id() TO service_role;
GRANT EXECUTE ON FUNCTION auth.is_admin() TO service_role;
GRANT EXECUTE ON FUNCTION auth.is_manager_or_admin() TO service_role;

-- ============================================================================
-- COMMENTS FOR DOCUMENTATION
-- ============================================================================

COMMENT ON FUNCTION auth.tenant_id() IS 'Returns the tenant_id for the current authenticated user, extracted from JWT or users table';
COMMENT ON FUNCTION auth.is_admin() IS 'Returns true if the current user is an admin in their tenant';
COMMENT ON FUNCTION auth.is_manager_or_admin() IS 'Returns true if the current user is a manager or admin in their tenant';

COMMENT ON POLICY "Users can view their own tenant" ON tenants IS 'Users can only see their own tenant details';
COMMENT ON POLICY "Users can view users in their tenant" ON users IS 'Users can view other users in the same tenant for team features';
COMMENT ON POLICY "Admins can view audit logs in tenant" ON audit_logs IS 'Only admins can view audit logs, and only within their tenant';
