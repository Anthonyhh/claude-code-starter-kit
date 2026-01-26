/**
 * Session management utilities for login flow.
 *
 * Handles:
 * - Session creation with device/location tracking
 * - Session activity updates
 * - Session listing and revocation
 *
 * AUTH-07/AUTH-08: View and manage active sessions
 */

import { createAdminClient } from '@/lib/supabase/server';
import { UAParser } from 'ua-parser-js';
import { auditLog } from '@/lib/audit';
import { AuditAction, EntityType } from '@/lib/audit/types';

/**
 * Parsed session info for display
 */
export interface SessionInfo {
  id: string;
  deviceType: string;
  browserName: string;
  browserVersion: string;
  osName: string;
  osVersion: string;
  ipAddress: string | null;
  locationCity: string | null;
  locationCountry: string | null;
  lastActiveAt: string;
  createdAt: string;
  isCurrent: boolean;
}

/**
 * Parse user agent string for device info
 */
export function parseUserAgent(userAgent: string | null): {
  deviceType: string;
  browserName: string;
  browserVersion: string;
  osName: string;
  osVersion: string;
} {
  if (!userAgent) {
    return {
      deviceType: 'Unknown',
      browserName: 'Unknown',
      browserVersion: '',
      osName: 'Unknown',
      osVersion: '',
    };
  }

  const parser = new UAParser(userAgent);
  const result = parser.getResult();

  return {
    deviceType: result.device.type || 'desktop',
    browserName: result.browser.name || 'Unknown',
    browserVersion: result.browser.version || '',
    osName: result.os.name || 'Unknown',
    osVersion: result.os.version || '',
  };
}

/**
 * Get approximate location from IP address.
 * Uses free ip-api.com service (45 req/min limit).
 * Falls back gracefully if unavailable.
 */
export async function getLocationFromIP(ip: string | null): Promise<{
  city: string | null;
  country: string | null;
}> {
  // Skip for local development
  if (!ip || ip === '127.0.0.1' || ip === '::1' || ip.startsWith('192.168.') || ip.startsWith('10.')) {
    return { city: 'Local', country: 'Development' };
  }

  try {
    const response = await fetch(`http://ip-api.com/json/${ip}?fields=city,country,status`, {
      signal: AbortSignal.timeout(3000),
    });

    if (response.ok) {
      const data = await response.json();
      if (data.status !== 'fail') {
        return { city: data.city || null, country: data.country || null };
      }
    }
  } catch (error) {
    console.warn('[Session] IP lookup failed:', error);
  }

  return { city: 'Unknown', country: 'Unknown' };
}

/**
 * Create a new session record
 */
export async function createSession(
  userId: string,
  tenantId: string,
  ipAddress: string | null,
  userAgent: string | null
): Promise<string> {
  const supabase = createAdminClient();

  const deviceInfo = parseUserAgent(userAgent);
  const location = await getLocationFromIP(ipAddress);

  // Calculate expiry (7 days for refresh token)
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + 7);

  const { data, error } = await supabase
    .from('sessions')
    .insert({
      user_id: userId,
      tenant_id: tenantId,
      device_fingerprint: `${deviceInfo.browserName}-${deviceInfo.osName}-${ipAddress || 'unknown'}`,
      ip_address: ipAddress,
      user_agent: userAgent,
      location_city: location.city,
      location_country: location.country,
      last_active_at: new Date().toISOString(),
      expires_at: expiresAt.toISOString(),
    })
    .select('id')
    .single();

  if (error) {
    console.error('[Session] Create failed:', error);
    throw error;
  }

  // Audit log
  await auditLog({
    tenantId,
    userId,
    action: AuditAction.SESSION_CREATED,
    entityType: EntityType.SESSION,
    entityId: data.id,
    oldValues: null,
    newValues: {
      device: deviceInfo.deviceType,
      browser: deviceInfo.browserName,
      location: `${location.city}, ${location.country}`,
    },
    ipAddress,
    userAgent,
  });

  return data.id;
}

/**
 * Update session last active timestamp
 */
export async function updateSessionActivity(sessionId: string): Promise<void> {
  const supabase = createAdminClient();

  await supabase
    .from('sessions')
    .update({ last_active_at: new Date().toISOString() })
    .eq('id', sessionId);
}

/**
 * Get all active sessions for a user
 */
export async function getActiveSessions(userId: string): Promise<SessionInfo[]> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('sessions')
    .select('*')
    .eq('user_id', userId)
    .is('revoked_at', null)
    .gt('expires_at', new Date().toISOString())
    .order('last_active_at', { ascending: false });

  if (error) {
    console.error('[Session] Get active sessions failed:', error);
    throw error;
  }

  return (data || []).map(session => {
    const deviceInfo = parseUserAgent(session.user_agent);
    return {
      id: session.id,
      deviceType: deviceInfo.deviceType,
      browserName: deviceInfo.browserName,
      browserVersion: deviceInfo.browserVersion,
      osName: deviceInfo.osName,
      osVersion: deviceInfo.osVersion,
      ipAddress: session.ip_address,
      locationCity: session.location_city,
      locationCountry: session.location_country,
      lastActiveAt: session.last_active_at,
      createdAt: session.created_at,
      isCurrent: false, // Will be set by caller
    };
  });
}

/**
 * Revoke a specific session
 */
export async function revokeSession(
  sessionId: string,
  userId: string,
  tenantId: string,
  ipAddress: string | null,
  userAgent: string | null
): Promise<void> {
  const supabase = createAdminClient();

  const { error } = await supabase
    .from('sessions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('id', sessionId)
    .eq('user_id', userId); // Ensure user owns session

  if (error) {
    console.error('[Session] Revoke failed:', error);
    throw error;
  }

  // Audit log
  await auditLog({
    tenantId,
    userId,
    action: AuditAction.SESSION_REVOKED,
    entityType: EntityType.SESSION,
    entityId: sessionId,
    oldValues: null,
    newValues: { revoked_by: 'user' },
    ipAddress,
    userAgent,
  });
}

/**
 * Revoke all sessions except current
 */
export async function revokeAllOtherSessions(
  currentSessionId: string,
  userId: string,
  tenantId: string,
  ipAddress: string | null,
  userAgent: string | null
): Promise<number> {
  const supabase = createAdminClient();

  const { data, error } = await supabase
    .from('sessions')
    .update({ revoked_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('revoked_at', null)
    .neq('id', currentSessionId)
    .select('id');

  if (error) {
    console.error('[Session] Revoke all failed:', error);
    throw error;
  }

  const revokedCount = data?.length || 0;

  // Audit log
  await auditLog({
    tenantId,
    userId,
    action: AuditAction.SESSION_REVOKED,
    entityType: EntityType.USER,
    entityId: userId,
    oldValues: null,
    newValues: {
      action: 'revoke_all_other',
      count: revokedCount,
    },
    ipAddress,
    userAgent,
  });

  return revokedCount;
}
