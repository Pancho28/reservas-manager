import { isIP } from 'node:net';
import { NextRequest } from 'next/server';
import { cookies } from 'next/headers';
import { IUserProfile } from '@reservas/shared';

function parseUserProfileCookie(rawCookie?: string): IUserProfile | null {
  if (!rawCookie) return null;
  try {
    return JSON.parse(rawCookie) as IUserProfile;
  } catch {
    return null;
  }
}

export function getGatewayBaseUrl(): string {
  return (
    process.env.GATEWAY_URL ||
    process.env.NEXT_PUBLIC_GATEWAY_URL ||
    'http://localhost:8000'
  ).replace(/\/$/, '');
}

export function getGatewayClientId(): string {
  return process.env.GATEWAY_CLIENT_ID || 'reservasmanager';
}

export function getReservasGatewayUrl(apiPath: string): string {
  const normalizedPath = apiPath.startsWith('/') ? apiPath : `/${apiPath}`;
  return `${getGatewayBaseUrl()}/reservas${normalizedPath}`;
}

function parseValidIp(raw?: string | null): string | null {
  if (!raw || /[\r\n]/.test(raw)) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  return isIP(trimmed) !== 0 ? trimmed : null;
}

function getTrustedProxyHops(): number {
  const parsed = Number.parseInt(process.env.BFF_TRUSTED_PROXY_HOPS || '', 10);
  if (Number.isNaN(parsed) || parsed < 1) return 1;
  return parsed;
}

function extractTrustedClientIp(req?: NextRequest): string | null {
  if (!req) return null;
  const xff = req.headers.get('x-forwarded-for');
  if (xff) {
    const parts = xff.split(',').map((part) => part.trim()).filter(Boolean);
    const idx = parts.length - getTrustedProxyHops();
    if (idx >= 0) {
      const valid = parseValidIp(parts[idx]);
      if (valid) return valid;
    }
  }
  return parseValidIp(req.headers.get('x-real-ip'));
}

function appendBffTrustHeaders(headers: Record<string, string>, req?: NextRequest): void {
  const secret = process.env.BFF_TRUST_SECRET?.trim();
  if (!secret) return;
  const clientIp = extractTrustedClientIp(req);
  if (!clientIp) return;
  headers['X-Bff-Trust-Secret'] = secret;
  headers['X-Forwarded-Client-Ip'] = clientIp;
}

function appendForwardedHeaders(headers: Record<string, string>, req?: NextRequest): void {
  if (!req) return;
  const forwardedFor = req.headers.get('x-forwarded-for') || req.headers.get('x-real-ip');
  if (forwardedFor) {
    headers['X-Forwarded-For'] = forwardedFor;
  }
  const timezone = req.headers.get('x-timezone');
  if (timezone) {
    headers['X-Timezone'] = timezone;
  }
}

export function getPublicApiHeaders(req?: NextRequest): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Client-Id': getGatewayClientId(),
  };
  appendForwardedHeaders(headers, req);
  appendBffTrustHeaders(headers, req);
  return headers;
}

/**
 * Genera los encabezados seguros hacia el API Gateway a partir de la cookie de sesión.
 * El Gateway valida el JWT e inyecta X-Internal-Api-Key, X-User-Id y X-User-Role hacia NestJS.
 */
export function getContextHeaders(req?: NextRequest): Record<string, string> {
  const cookieStore = cookies();
  const sessionToken = cookieStore.get('session_token')?.value;
  const userProfile = parseUserProfileCookie(cookieStore.get('user_profile')?.value);

  const activeStaff =
    userProfile?.staffAssignments?.find((a) => a.isActive) || userProfile?.staffAssignments?.[0];

  const headers = getPublicApiHeaders(req);
  if (sessionToken) {
    headers['Authorization'] = `Bearer ${sessionToken}`;
  }

  const restaurantId = req?.headers.get('x-restaurant-id') || activeStaff?.restaurantId;
  if (restaurantId) {
    headers['X-Restaurant-Id'] = restaurantId;
  }

  return headers;
}
