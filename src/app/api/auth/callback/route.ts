/**
 * Auth callback route for Supabase OAuth and OTP callbacks.
 *
 * Handles:
 * - Email OTP verification callbacks
 * - OAuth provider callbacks (future)
 *
 * After successful verification, redirects to appropriate next step.
 */

import { createClient } from '@/lib/supabase/server';
import { NextResponse, type NextRequest } from 'next/server';

export async function GET(request: NextRequest) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const token_hash = requestUrl.searchParams.get('token_hash');
  const type = requestUrl.searchParams.get('type');
  const next = requestUrl.searchParams.get('next') || '/dashboard';

  // Handle OAuth code exchange
  if (code) {
    const supabase = await createClient();
    const { error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error) {
      // Successful OAuth, redirect to next page
      return NextResponse.redirect(new URL(next, request.url));
    }
  }

  // Handle email OTP verification (magic link)
  if (token_hash && type) {
    const supabase = await createClient();

    // Verify the token
    const { data, error } = await supabase.auth.verifyOtp({
      type: type as 'email' | 'signup' | 'recovery' | 'invite',
      token_hash,
    });

    if (!error && data.user) {
      // Check if user needs MFA setup
      const { data: userData } = await supabase
        .from('users')
        .select('mfa_secret, status')
        .eq('id', data.user.id)
        .single();

      if (userData) {
        if (!userData.mfa_secret && userData.status === 'pending_verification') {
          // User needs to set up MFA
          return NextResponse.redirect(new URL('/setup-mfa', request.url));
        }

        if (userData.status === 'active') {
          // User is fully verified, go to dashboard
          return NextResponse.redirect(new URL(next, request.url));
        }
      }
    }
  }

  // Error case - redirect to login with error
  const errorUrl = new URL('/login', request.url);
  errorUrl.searchParams.set('error', 'auth_callback_error');
  return NextResponse.redirect(errorUrl);
}
