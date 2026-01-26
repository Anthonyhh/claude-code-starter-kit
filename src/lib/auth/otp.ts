import { createAdminClient } from '@/lib/supabase/server';

/**
 * OTP verification utilities using Supabase Auth.
 * Supabase handles email/SMS sending and OTP generation internally.
 *
 * For email: Uses Supabase's built-in email provider (or custom SMTP)
 * For SMS: Requires Twilio/Vonage integration in Supabase Auth settings
 */

/**
 * Send OTP via Supabase Auth for email or SMS verification.
 *
 * @param identifier - Email address or phone number (E.164 format)
 * @param type - 'email' or 'sms'
 * @returns Success status and optional error message
 */
export async function sendOTP(
  identifier: string,
  type: 'email' | 'sms'
): Promise<{ success: boolean; error?: string }> {
  const supabase = createAdminClient();

  try {
    if (type === 'email') {
      const { error } = await supabase.auth.signInWithOtp({
        email: identifier,
        options: {
          shouldCreateUser: false, // Only verify, don't create new user
        },
      });

      if (error) {
        console.error('[OTP] Email OTP send error:', error.message);
        return { success: false, error: error.message };
      }
    } else {
      const { error } = await supabase.auth.signInWithOtp({
        phone: identifier,
        options: {
          shouldCreateUser: false,
        },
      });

      if (error) {
        console.error('[OTP] SMS OTP send error:', error.message);
        return { success: false, error: error.message };
      }
    }

    console.log(`[OTP] ${type} OTP sent to ${identifier.slice(0, 3)}***`);
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[OTP] Unexpected error:', message);
    return { success: false, error: message };
  }
}

/**
 * Verify OTP code entered by user.
 *
 * @param identifier - Email address or phone number
 * @param token - 6-digit OTP code
 * @param type - 'email' or 'sms'
 * @returns Success status and optional error message
 */
export async function verifyOTP(
  identifier: string,
  token: string,
  type: 'email' | 'sms'
): Promise<{ success: boolean; error?: string }> {
  const supabase = createAdminClient();

  try {
    let error;

    if (type === 'email') {
      const result = await supabase.auth.verifyOtp({
        type: 'email',
        token,
        email: identifier,
      });
      error = result.error;
    } else {
      const result = await supabase.auth.verifyOtp({
        type: 'sms',
        token,
        phone: identifier,
      });
      error = result.error;
    }

    if (error) {
      console.error('[OTP] Verification error:', error.message);
      return { success: false, error: error.message };
    }

    console.log(`[OTP] ${type} OTP verified for ${identifier.slice(0, 3)}***`);
    return { success: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    console.error('[OTP] Unexpected verification error:', message);
    return { success: false, error: message };
  }
}

/**
 * Resend OTP code.
 * Implements rate limiting to prevent abuse.
 *
 * @param identifier - Email address or phone number
 * @param type - 'email' or 'sms'
 * @returns Success status and optional error message
 */
export async function resendOTP(
  identifier: string,
  type: 'email' | 'sms'
): Promise<{ success: boolean; error?: string }> {
  // Simply call sendOTP again - Supabase handles rate limiting internally
  // Default is 60 seconds between sends
  return sendOTP(identifier, type);
}
