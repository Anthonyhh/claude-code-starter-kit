import crypto from 'crypto';
import { PasswordValidationResult } from './types';

/**
 * Check if password appears in HaveIBeenPwned breach database.
 * Uses k-anonymity: only sends first 5 chars of SHA1 hash to protect password privacy.
 *
 * @param password - The password to check
 * @returns true if password has been found in data breaches, false otherwise
 */
export async function checkBreachedPassword(password: string): Promise<boolean> {
  const sha1 = crypto.createHash('sha1').update(password).digest('hex').toUpperCase();
  const prefix = sha1.slice(0, 5);
  const suffix = sha1.slice(5);

  try {
    const response = await fetch(
      `https://api.pwnedpasswords.com/range/${prefix}`,
      {
        headers: {
          'Add-Padding': 'true', // Prevent response size timing attacks
          'User-Agent': 'DICPOS-Platform/1.0',
        },
      }
    );

    if (!response.ok) {
      // Don't block registration if HIBP is down
      console.warn('[Password] HIBP check failed, allowing password');
      return false;
    }

    const text = await response.text();
    const lines = text.split('\n');

    for (const line of lines) {
      const parts = line.split(':');
      const hashSuffix = parts[0];
      const count = parts[1];
      if (hashSuffix && hashSuffix.trim() === suffix) {
        console.log(`[Password] Password found in ${count?.trim() ?? 'unknown'} breaches`);
        return true; // Password is breached
      }
    }

    return false; // Password not found in breaches
  } catch (error) {
    console.error('[Password] HIBP check error:', error);
    return false; // Don't block on errors
  }
}

/**
 * Validate password meets complexity requirements and is not breached.
 *
 * Requirements:
 * - Minimum 12 characters
 * - At least one uppercase letter
 * - At least one lowercase letter
 * - At least one number
 * - At least one special character
 * - Not found in HaveIBeenPwned database
 *
 * @param password - The password to validate
 * @returns Validation result with valid flag and any error messages
 */
export async function validatePassword(password: string): Promise<PasswordValidationResult> {
  const errors: string[] = [];

  // Check complexity requirements
  if (password.length < 12) {
    errors.push('Password must be at least 12 characters');
  }
  if (!/[A-Z]/.test(password)) {
    errors.push('Password must contain an uppercase letter');
  }
  if (!/[a-z]/.test(password)) {
    errors.push('Password must contain a lowercase letter');
  }
  if (!/[0-9]/.test(password)) {
    errors.push('Password must contain a number');
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    errors.push('Password must contain a special character');
  }

  // Only check breach database if password meets complexity requirements
  // (avoid unnecessary API calls for invalid passwords)
  if (errors.length === 0) {
    const isBreached = await checkBreachedPassword(password);
    if (isBreached) {
      errors.push('This password has appeared in a data breach. Please choose a different password.');
    }
  }

  return { valid: errors.length === 0, errors };
}

/**
 * Calculate password strength score (0-100).
 * Used for real-time UI feedback during password entry.
 *
 * @param password - The password to score
 * @returns Score from 0-100 and strength label
 */
export function calculatePasswordStrength(password: string): {
  score: number;
  label: 'weak' | 'fair' | 'good' | 'strong';
} {
  let score = 0;

  // Length scoring
  if (password.length >= 8) score += 10;
  if (password.length >= 12) score += 15;
  if (password.length >= 16) score += 10;
  if (password.length >= 20) score += 5;

  // Character variety scoring
  if (/[a-z]/.test(password)) score += 10;
  if (/[A-Z]/.test(password)) score += 10;
  if (/[0-9]/.test(password)) score += 10;
  if (/[^A-Za-z0-9]/.test(password)) score += 15;

  // Bonus for multiple special characters
  const specialCount = (password.match(/[^A-Za-z0-9]/g) || []).length;
  if (specialCount >= 2) score += 5;
  if (specialCount >= 3) score += 5;

  // Bonus for mixed case
  const upperCount = (password.match(/[A-Z]/g) || []).length;
  const lowerCount = (password.match(/[a-z]/g) || []).length;
  if (upperCount >= 2 && lowerCount >= 2) score += 5;

  // Cap at 100
  score = Math.min(score, 100);

  // Determine label
  let label: 'weak' | 'fair' | 'good' | 'strong';
  if (score < 30) label = 'weak';
  else if (score < 50) label = 'fair';
  else if (score < 70) label = 'good';
  else label = 'strong';

  return { score, label };
}
