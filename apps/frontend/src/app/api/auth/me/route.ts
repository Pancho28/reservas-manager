import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { IUserProfile } from '@reservas/shared';
import {
  getContextHeaders,
  getGatewayBaseUrl,
  getGatewayClientId,
  getReservasGatewayUrl,
} from '@/lib/context-headers';

const SESSION_MAX_AGE = 60 * 60 * 24 * 7;

function parseStoredProfile(rawCookie?: string): IUserProfile | null {
  if (!rawCookie) return null;
  try {
    return JSON.parse(rawCookie) as IUserProfile;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const cookieStore = cookies();
  const token = cookieStore.get('session_token')?.value;
  if (!token) {
    return NextResponse.json({ user: null }, { status: 401 });
  }

  const storedProfile = parseStoredProfile(cookieStore.get('user_profile')?.value);
  const headers = getContextHeaders(req);

  try {
    const res = await fetch(getReservasGatewayUrl('/api/v1/users/me'), {
      headers,
      cache: 'no-store',
    });

    if (res.status === 403 || res.status === 401 || res.status === 404) {
      cookieStore.delete('session_token');
      cookieStore.delete('user_profile');
      await fetch(`${getGatewayBaseUrl()}/auth/logout`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'X-Client-Id': getGatewayClientId() },
      }).catch(() => {});

      const status = res.status === 403 ? 403 : 401;
      return NextResponse.json(
        {
          user: null,
          message:
            status === 403
              ? 'Tu cuenta se encuentra inactiva. Contacta al administrador.'
              : 'Sesión expirada o inválida.',
        },
        { status }
      );
    }

    if (!res.ok) {
      return NextResponse.json(
        { user: storedProfile || null, message: 'Error temporal al refrescar perfil.' },
        { status: storedProfile ? 200 : 502 }
      );
    }

    const freshProfile = (await res.json()) as IUserProfile;
    cookieStore.set('user_profile', JSON.stringify(freshProfile), {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: SESSION_MAX_AGE,
    });

    return NextResponse.json({ user: freshProfile });
  } catch {
    if (storedProfile) {
      return NextResponse.json({ user: storedProfile });
    }
    return NextResponse.json({ user: null }, { status: 503 });
  }
}
