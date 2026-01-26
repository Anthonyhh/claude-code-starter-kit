/**
 * Authentication tRPC router for user registration and login.
 *
 * Handles:
 * - Password validation with HaveIBeenPwned breach check
 * - User registration with OTP verification
 * - MFA setup with TOTP
 * - Login with MFA verification
 * - Session management
 *
 * Meets AUTH-01 through AUTH-08 requirements.
 */

import { z } from 'zod';
import { router, publicProcedure, protectedProcedure } from '../trpc';
import { TRPCError } from '@trpc/server';
import { RegisterInputSchema, OTPVerifySchema, MFASetupSchema, MFAVerifySchema } from '@/lib/auth/types';
import { validatePassword } from '@/lib/auth/password';
import { sendOTP, verifyOTP } from '@/lib/auth/otp';
import {
  generateTOTPSecret,
  generateTOTPQRCode,
  verifyTOTP,
  generateBackupCodes,
  hashBackupCode,
  verifyBackupCode,
} from '@/lib/auth/mfa';
import { auditLog, AuditAction, EntityType } from '@/lib/audit';
import { checkRateLimit, recordFailedLogin, clearFailedLogins, isAccountLocked } from '@/lib/security/rate-limiter';
import { createSession } from '@/lib/auth/session';
import { requestPasswordReset, resetPassword, changePassword } from '@/lib/auth/password-reset';

/**
 * Auth router with registration flow procedures.
 */
export const authRouter = router({
  /**
   * Step 1: Validate password and check for breaches.
   * Called during form input for real-time feedback.
   */
  validatePassword: publicProcedure
    .input(z.object({ password: z.string() }))
    .mutation(async ({ input }) => {
      return validatePassword(input.password);
    }),

  /**
   * Step 2: Register user and send OTP.
   * Creates Supabase auth user and app user record.
   */
  register: publicProcedure
    .input(RegisterInputSchema)
    .mutation(async ({ ctx, input }) => {
      // Validate password first
      const passwordResult = await validatePassword(input.password);
      if (!passwordResult.valid) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: passwordResult.errors.join(', '),
        });
      }

      // Get tenant by slug
      const { data: tenant, error: tenantError } = await ctx.adminSupabase
        .from('tenants')
        .select('id, name')
        .eq('slug', input.tenantSlug)
        .single();

      if (tenantError || !tenant) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'Invalid investment club. Please check the club code.',
        });
      }

      // Check if user already exists in this tenant
      const identifier = input.email || input.phone;
      const identifierField = input.email ? 'email' : 'phone';

      const { data: existingUser } = await ctx.adminSupabase
        .from('users')
        .select('id')
        .eq('tenant_id', tenant.id)
        .eq(identifierField, identifier)
        .maybeSingle();

      if (existingUser) {
        throw new TRPCError({
          code: 'CONFLICT',
          message: `A user with this ${identifierField} already exists in this club.`,
        });
      }

      // Create user with Supabase Auth
      // Only include email/phone if provided (avoids undefined type issues)
      const { data: authData, error: authError } = await ctx.adminSupabase.auth.admin.createUser({
        ...(input.email ? { email: input.email } : {}),
        ...(input.phone ? { phone: input.phone } : {}),
        password: input.password,
        email_confirm: false, // We use OTP verification
        phone_confirm: false,
        user_metadata: {
          tenant_id: tenant.id,
        },
      });

      if (authError || !authData.user) {
        console.error('[Auth] Supabase auth creation failed:', authError);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to create account. Please try again.',
        });
      }

      // Create user record in users table with consent tracking
      const now = new Date().toISOString();
      const { error: userError } = await ctx.adminSupabase.from('users').insert({
        id: authData.user.id,
        tenant_id: tenant.id,
        email: input.email || '',
        phone: input.phone,
        role: 'investor',
        status: 'pending_verification',
        // SEC-06/SEC-07: Store consent timestamps for PDPL/GDPR compliance
        consent_terms_at: now,
        consent_privacy_at: now,
        consent_marketing: input.consentMarketing,
        consent_marketing_at: input.consentMarketing ? now : null,
      });

      if (userError) {
        // Cleanup auth user if database insert fails
        await ctx.adminSupabase.auth.admin.deleteUser(authData.user.id);
        console.error('[Auth] User record creation failed:', userError);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to complete registration. Please try again.',
        });
      }

      // Send OTP for verification
      const otpType = input.email ? 'email' : 'sms';
      const otpResult = await sendOTP(identifier!, otpType);

      if (!otpResult.success) {
        console.warn('[Auth] OTP send failed:', otpResult.error);
        // Don't fail registration, user can request resend
      }

      // Audit log
      await auditLog({
        tenantId: tenant.id,
        userId: authData.user.id,
        action: AuditAction.USER_REGISTERED,
        entityType: EntityType.USER,
        entityId: authData.user.id,
        oldValues: null,
        newValues: {
          email: input.email,
          phone: input.phone,
          tenant_name: tenant.name,
        },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return {
        userId: authData.user.id,
        requiresOTPVerification: true,
        identifier: identifier!,
        identifierType: otpType,
      };
    }),

  /**
   * Resend OTP for verification.
   */
  resendOTP: publicProcedure
    .input(z.object({
      identifier: z.string(),
      type: z.enum(['email', 'sms']),
    }))
    .mutation(async ({ input }) => {
      const result = await sendOTP(input.identifier, input.type);
      if (!result.success) {
        throw new TRPCError({
          code: 'TOO_MANY_REQUESTS',
          message: result.error || 'Please wait before requesting another code.',
        });
      }
      return { success: true };
    }),

  /**
   * Step 3: Verify OTP code.
   */
  verifyOTP: publicProcedure
    .input(OTPVerifySchema)
    .mutation(async ({ input }) => {
      const result = await verifyOTP(input.identifier, input.token, input.type);

      if (!result.success) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: result.error || 'Invalid verification code',
        });
      }

      return {
        success: true,
        requiresMFASetup: true,
        redirectTo: '/setup-mfa',
      };
    }),

  /**
   * Step 4: Initialize TOTP MFA setup.
   * Returns QR code and secret for authenticator app.
   */
  setupMFA: publicProcedure
    .input(MFASetupSchema)
    .mutation(async ({ ctx, input }) => {
      // Get user email for TOTP URI
      const { data: user, error: userError } = await ctx.adminSupabase
        .from('users')
        .select('email, tenant_id')
        .eq('id', input.userId)
        .single();

      if (userError || !user) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'User not found',
        });
      }

      const { secret, otpAuthUrl } = generateTOTPSecret(user.email);
      const qrCode = await generateTOTPQRCode(otpAuthUrl);

      // Store secret temporarily (will confirm after verification)
      const { error: updateError } = await ctx.adminSupabase
        .from('users')
        .update({ mfa_secret_pending: secret })
        .eq('id', input.userId);

      if (updateError) {
        console.error('[Auth] MFA secret storage failed:', updateError);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to initialize MFA setup',
        });
      }

      return {
        qrCode,
        secret, // Shown to user for manual entry if QR scan fails
      };
    }),

  /**
   * Step 5: Verify and confirm MFA setup.
   * Validates TOTP code, generates backup codes, activates account.
   */
  confirmMFA: publicProcedure
    .input(MFAVerifySchema)
    .mutation(async ({ ctx, input }) => {
      // Get pending MFA secret
      const { data: user, error: userError } = await ctx.adminSupabase
        .from('users')
        .select('mfa_secret_pending, tenant_id, email')
        .eq('id', input.userId)
        .single();

      if (userError || !user) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'User not found',
        });
      }

      if (!user.mfa_secret_pending) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'MFA setup not initiated. Please start setup again.',
        });
      }

      // Verify TOTP code
      const isValid = await verifyTOTP(input.token, user.mfa_secret_pending);
      if (!isValid) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: 'Invalid MFA code. Please check your authenticator app and try again.',
        });
      }

      // Generate backup codes
      const backupCodes = generateBackupCodes(10);
      const hashedCodes = await Promise.all(backupCodes.map(hashBackupCode));

      // Confirm MFA setup and activate account
      const now = new Date().toISOString();
      const { error: updateError } = await ctx.adminSupabase
        .from('users')
        .update({
          mfa_secret: user.mfa_secret_pending,
          mfa_secret_pending: null,
          mfa_backup_codes: hashedCodes,
          mfa_verified_at: now,
          status: 'active', // Account now fully active
        })
        .eq('id', input.userId);

      if (updateError) {
        console.error('[Auth] MFA confirmation failed:', updateError);
        throw new TRPCError({
          code: 'INTERNAL_SERVER_ERROR',
          message: 'Failed to complete MFA setup',
        });
      }

      // Audit log
      await auditLog({
        tenantId: user.tenant_id,
        userId: input.userId,
        action: AuditAction.MFA_ENABLED,
        entityType: EntityType.USER,
        entityId: input.userId,
        oldValues: null,
        newValues: { mfa_type: 'totp', backup_codes_count: 10 },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      // Return backup codes - IMPORTANT: show only once!
      return {
        success: true,
        backupCodes, // Plaintext - user must save these now
      };
    }),

  // =========================================================================
  // LOGIN FLOW (AUTH-05 through AUTH-08)
  // =========================================================================

  /**
   * Step 1: Validate credentials (before MFA).
   * Returns requiresMFA if user has MFA enabled.
   */
  login: publicProcedure
    .input(z.object({
      identifier: z.string().min(1, 'Email or phone is required'),
      password: z.string().min(1, 'Password is required'),
    }))
    .mutation(async ({ ctx, input }) => {
      // Check if account is locked
      const lockStatus = await isAccountLocked(input.identifier);
      if (lockStatus.locked) {
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: `Account temporarily locked. Try again after ${lockStatus.lockedUntil?.toLocaleTimeString() || 'some time'}.`,
        });
      }

      // Rate limiting
      const rateLimit = await checkRateLimit(ctx.ipAddress || input.identifier, 'login');
      if (!rateLimit.success) {
        throw new TRPCError({
          code: 'TOO_MANY_REQUESTS',
          message: `Too many login attempts. Try again in ${rateLimit.retryAfter} seconds.`,
        });
      }

      // Determine if identifier is email or phone
      const isEmail = input.identifier.includes('@');

      // Attempt sign in with Supabase Auth
      const { data, error } = await ctx.supabase.auth.signInWithPassword({
        ...(isEmail ? { email: input.identifier } : { phone: input.identifier }),
        password: input.password,
      });

      if (error || !data.user) {
        // Record failed attempt
        await recordFailedLogin(input.identifier, ctx.ipAddress);

        await auditLog({
          tenantId: 'system',
          userId: null,
          action: AuditAction.LOGIN_FAILED,
          entityType: EntityType.USER,
          entityId: null,
          oldValues: null,
          newValues: { identifier: input.identifier, reason: error?.message || 'Invalid credentials' },
          ipAddress: ctx.ipAddress,
          userAgent: ctx.userAgent,
        });

        throw new TRPCError({
          code: 'UNAUTHORIZED',
          message: 'Invalid email/phone or password',
        });
      }

      // Clear failed attempts on successful password verification
      await clearFailedLogins(input.identifier);

      // Get user's MFA status and tenant
      const { data: user } = await ctx.adminSupabase
        .from('users')
        .select('id, tenant_id, mfa_secret, status')
        .eq('id', data.user.id)
        .single();

      if (!user) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'User account not found',
        });
      }

      // Check if account is active
      if (user.status === 'suspended') {
        await ctx.supabase.auth.signOut();
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Your account has been suspended. Please contact support.',
        });
      }

      if (user.status === 'pending_verification') {
        await ctx.supabase.auth.signOut();
        throw new TRPCError({
          code: 'FORBIDDEN',
          message: 'Please complete email/phone verification first.',
        });
      }

      // Check if MFA is required
      if (user.mfa_secret) {
        // Don't create session yet - need MFA verification
        return {
          requiresMFA: true,
          userId: data.user.id,
          tenantId: user.tenant_id,
        };
      }

      // No MFA - create session directly
      const sessionId = await createSession(
        data.user.id,
        user.tenant_id,
        ctx.ipAddress,
        ctx.userAgent
      );

      await auditLog({
        tenantId: user.tenant_id,
        userId: data.user.id,
        action: AuditAction.USER_LOGGED_IN,
        entityType: EntityType.USER,
        entityId: data.user.id,
        oldValues: null,
        newValues: { sessionId, mfa_verified: false },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return {
        requiresMFA: false,
        sessionId,
        redirectTo: '/dashboard',
      };
    }),

  /**
   * Step 2: Verify MFA code during login.
   * Creates session on successful verification.
   */
  verifyLoginMFA: publicProcedure
    .input(z.object({
      userId: z.string().uuid(),
      tenantId: z.string().uuid(),
      code: z.string().min(1, 'Code is required'),
      isBackupCode: z.boolean().default(false),
    }))
    .mutation(async ({ ctx, input }) => {
      // Get user with MFA details
      const { data: user } = await ctx.adminSupabase
        .from('users')
        .select('id, tenant_id, mfa_secret, mfa_backup_codes')
        .eq('id', input.userId)
        .single();

      if (!user || !user.mfa_secret) {
        throw new TRPCError({
          code: 'NOT_FOUND',
          message: 'User not found or MFA not configured',
        });
      }

      let isValid = false;

      if (input.isBackupCode) {
        // Verify backup code
        const codeIndex = await verifyBackupCode(input.code, user.mfa_backup_codes || []);

        if (codeIndex >= 0) {
          isValid = true;
          // Remove used backup code
          const backupCodes = [...(user.mfa_backup_codes || [])];
          backupCodes.splice(codeIndex, 1);

          await ctx.adminSupabase
            .from('users')
            .update({ mfa_backup_codes: backupCodes })
            .eq('id', input.userId);
        }
      } else {
        // Verify TOTP
        isValid = await verifyTOTP(input.code, user.mfa_secret);
      }

      if (!isValid) {
        await auditLog({
          tenantId: user.tenant_id,
          userId: input.userId,
          action: AuditAction.LOGIN_FAILED,
          entityType: EntityType.USER,
          entityId: input.userId,
          oldValues: null,
          newValues: {
            reason: 'Invalid MFA code',
            isBackupCode: input.isBackupCode,
          },
          ipAddress: ctx.ipAddress,
          userAgent: ctx.userAgent,
        });

        throw new TRPCError({
          code: 'UNAUTHORIZED',
          message: input.isBackupCode
            ? 'Invalid backup code'
            : 'Invalid verification code. Please try again.',
        });
      }

      // MFA verified - create session
      const sessionId = await createSession(
        user.id,
        user.tenant_id,
        ctx.ipAddress,
        ctx.userAgent
      );

      await auditLog({
        tenantId: user.tenant_id,
        userId: user.id,
        action: AuditAction.USER_LOGGED_IN,
        entityType: EntityType.USER,
        entityId: user.id,
        oldValues: null,
        newValues: {
          sessionId,
          mfa_verified: true,
          used_backup_code: input.isBackupCode,
        },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      // Also log MFA verification
      await auditLog({
        tenantId: user.tenant_id,
        userId: user.id,
        action: AuditAction.MFA_VERIFIED,
        entityType: EntityType.USER,
        entityId: user.id,
        oldValues: null,
        newValues: { method: input.isBackupCode ? 'backup_code' : 'totp' },
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return {
        success: true,
        sessionId,
        redirectTo: '/dashboard',
      };
    }),

  /**
   * Logout - sign out and invalidate session.
   */
  logout: protectedProcedure
    .mutation(async ({ ctx }) => {
      await ctx.supabase.auth.signOut();

      await auditLog({
        tenantId: ctx.tenantId,
        userId: ctx.user.id,
        action: AuditAction.USER_LOGGED_OUT,
        entityType: EntityType.USER,
        entityId: ctx.user.id,
        oldValues: null,
        newValues: null,
        ipAddress: ctx.ipAddress,
        userAgent: ctx.userAgent,
      });

      return { success: true };
    }),

  // =========================================================================
  // PASSWORD RESET FLOW (AUTH-10)
  // =========================================================================

  /**
   * Request password reset email.
   * Always returns success to prevent email enumeration attacks.
   */
  requestPasswordReset: publicProcedure
    .input(z.object({
      email: z.string().email('Please enter a valid email address'),
    }))
    .mutation(async ({ ctx, input }) => {
      // Rate limiting to prevent abuse
      const rateLimit = await checkRateLimit(ctx.ipAddress || input.email, 'password-reset');
      if (!rateLimit.success) {
        throw new TRPCError({
          code: 'TOO_MANY_REQUESTS',
          message: `Too many reset requests. Try again in ${rateLimit.retryAfter} seconds.`,
        });
      }

      return requestPasswordReset(
        input.email,
        ctx.ipAddress,
        ctx.userAgent
      );
    }),

  /**
   * Complete password reset with new password.
   * User must be authenticated via the reset token from email link.
   */
  resetPassword: publicProcedure
    .input(z.object({
      newPassword: z.string().min(1, 'Password is required'),
    }))
    .mutation(async ({ ctx, input }) => {
      const result = await resetPassword(
        input.newPassword,
        ctx.ipAddress,
        ctx.userAgent
      );

      if (!result.success && result.errors) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: result.errors.join(', '),
        });
      }

      return result;
    }),

  /**
   * Change password for authenticated user (from settings page).
   * Requires current password verification.
   */
  changePassword: protectedProcedure
    .input(z.object({
      currentPassword: z.string().min(1, 'Current password is required'),
      newPassword: z.string().min(1, 'New password is required'),
    }))
    .mutation(async ({ ctx, input }) => {
      const result = await changePassword(
        input.currentPassword,
        input.newPassword,
        ctx.user.id,
        ctx.tenantId,
        ctx.ipAddress,
        ctx.userAgent
      );

      if (!result.success && result.errors) {
        throw new TRPCError({
          code: 'BAD_REQUEST',
          message: result.errors.join(', '),
        });
      }

      return result;
    }),
});
