import { z } from 'zod';

/**
 * Password complexity requirements:
 * - Minimum 12 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 * - At least one special character
 */
export const PasswordSchema = z.string()
  .min(12, 'Password must be at least 12 characters')
  .regex(/[A-Z]/, 'Password must contain uppercase letter')
  .regex(/[a-z]/, 'Password must contain lowercase letter')
  .regex(/[0-9]/, 'Password must contain number')
  .regex(/[^A-Za-z0-9]/, 'Password must contain special character');

export const EmailSchema = z.string().email('Invalid email address');

export const PhoneSchema = z.string().regex(
  /^\+[1-9]\d{6,14}$/,
  'Invalid phone number (use E.164 format, e.g., +966501234567)'
);

/**
 * Registration input schema with consent tracking for SEC-06/SEC-07 (PDPL/GDPR compliance)
 */
export const RegisterInputSchema = z.object({
  email: EmailSchema.optional(),
  phone: PhoneSchema.optional(),
  password: PasswordSchema,
  tenantSlug: z.string().min(1, 'Investment club is required'),
  // SEC-06/SEC-07: Basic consent tracking for PDPL/GDPR
  // Full compliance (data access requests, deletion, residency) deferred to Phase 2
  consentTerms: z.boolean().refine(v => v === true, {
    message: 'You must accept the terms and conditions',
  }),
  consentPrivacy: z.boolean().refine(v => v === true, {
    message: 'You must accept the privacy policy',
  }),
  consentMarketing: z.boolean().default(false), // Optional marketing consent
}).refine(data => data.email || data.phone, {
  message: 'Either email or phone is required',
});

export type RegisterInput = z.infer<typeof RegisterInputSchema>;

/**
 * OTP verification input
 */
export const OTPVerifySchema = z.object({
  identifier: z.string().min(1, 'Email or phone is required'),
  token: z.string().length(6, 'OTP must be 6 digits'),
  type: z.enum(['email', 'sms']),
});

export type OTPVerifyInput = z.infer<typeof OTPVerifySchema>;

/**
 * MFA setup input
 */
export const MFASetupSchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
});

export type MFASetupInput = z.infer<typeof MFASetupSchema>;

/**
 * MFA verification input
 */
export const MFAVerifySchema = z.object({
  userId: z.string().uuid('Invalid user ID'),
  token: z.string().length(6, 'MFA code must be 6 digits'),
});

export type MFAVerifyInput = z.infer<typeof MFAVerifySchema>;

/**
 * Password validation result
 */
export interface PasswordValidationResult {
  valid: boolean;
  errors: string[];
}

/**
 * Registration result
 */
export interface RegisterResult {
  userId: string;
  requiresOTPVerification: boolean;
  identifier: string;
  identifierType: 'email' | 'sms';
}

/**
 * OTP verification result
 */
export interface OTPVerifyResult {
  success: boolean;
  requiresMFASetup: boolean;
  redirectTo: string;
}

/**
 * MFA setup result
 */
export interface MFASetupResult {
  qrCode: string;
  secret: string;
}

/**
 * MFA confirmation result
 */
export interface MFAConfirmResult {
  success: boolean;
  backupCodes: string[];
}
