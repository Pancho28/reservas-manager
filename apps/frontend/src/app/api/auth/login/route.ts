import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { loginSchema, SystemRoleEnum, IUserProfile } from '@reservas/shared';
import {
  getGatewayBaseUrl,
  getGatewayClientId,
  getPublicApiHeaders,
  getReservasGatewayUrl,
} from '@/lib/context-headers';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const SESSION_MAX_AGE = 60 * 60 * 24 * 7;
const INACTIVE_ACCOUNT_MSG = 'Tu cuenta se encuentra inactiva. Contacta al administrador.';

interface GatewayIdentity {
  token: string;
  userId: string;
  email: string;
  fullName: string;
  isGatewayAdmin: boolean;
}

function jsonError(statusCode: number, error: string, message: string): NextResponse {
  return NextResponse.json({ statusCode, error, message }, { status: statusCode });
}

async function revokeAndFail(
  token: string,
  statusCode: number,
  error: string,
  message: string,
  req?: NextRequest
): Promise<{ errorResponse: NextResponse }> {
  await fetch(`${getGatewayBaseUrl()}/auth/logout`, {
    method: 'POST',
    headers: { ...getPublicApiHeaders(req), Authorization: `Bearer ${token}` },
  }).catch(() => {});
  return { errorResponse: jsonError(statusCode, error, message) };
}

function decodeJwtPayload(token: string): Record<string, unknown> {
  if (!token.includes('.')) return {};
  try {
    return JSON.parse(Buffer.from(token.split('.')[1], 'base64').toString('utf-8')) as Record<string, unknown>;
  } catch {
    return {};
  }
}

async function mapGatewayFailure(res: Response): Promise<NextResponse> {
  const errBody = (await res.json().catch(() => ({}))) as Record<string, unknown>;
  const rawMsg = String(errBody.detail || errBody.message || errBody.error || '');
  console.error(`[POST /api/auth/login] Rechazo Gateway (${res.status}):`, rawMsg);

  if (res.status === 401) {
    return jsonError(401, 'Unauthorized', 'Credenciales incorrectas. Por favor verifique su correo y contraseña.');
  }
  if (res.status === 429) {
    return jsonError(429, 'Too Many Requests', 'Demasiados intentos. Espere unos minutos e intente nuevamente.');
  }
  const cleanMsg = rawMsg.replace(/\s*\[E-\d+\]/gi, '').trim() || 'No se pudo autenticar la cuenta. Verifique sus datos.';
  return jsonError(res.status, 'Authentication Error', cleanMsg);
}

async function authenticateWithGateway(
  email: string,
  password: string,
  req: NextRequest
): Promise<{ data?: Record<string, unknown>; errorResponse?: NextResponse }> {
  const clientId = getGatewayClientId();
  try {
    const res = await fetch(`${getGatewayBaseUrl()}/auth/login`, {
      method: 'POST',
      headers: getPublicApiHeaders(req),
      body: JSON.stringify({ email, password, client_id: clientId }),
    });
    if (!res.ok) return { errorResponse: await mapGatewayFailure(res) };
    return { data: (await res.json()) as Record<string, unknown> };
  } catch (err) {
    console.error('[POST /api/auth/login] Gateway inaccesible:', (err as Error).message);
    return {
      errorResponse: jsonError(503, 'Service Unavailable', 'El servicio de autenticación no está disponible. Intente más tarde.'),
    };
  }
}

function extractGatewayIdentity(
  gatewayData: Record<string, unknown>,
  fallbackEmail: string
): { identity?: GatewayIdentity; errorResponse?: NextResponse } {
  const token = String(gatewayData.token || gatewayData.access_token || gatewayData.accessToken || '');
  if (!token) {
    return { errorResponse: jsonError(502, 'Bad Gateway', 'El servidor de identidad no emitió un token válido.') };
  }

  const jwtPayload = decodeJwtPayload(token);
  const userObj =
    typeof gatewayData.user === 'object' && gatewayData.user !== null
      ? (gatewayData.user as Record<string, unknown>)
      : {};

  const userId = [gatewayData.id, userObj.id, jwtPayload.id, jwtPayload.user_id, jwtPayload.sub].find(
    (c): c is string => typeof c === 'string' && UUID_REGEX.test(c)
  );
  if (!userId) {
    return { errorResponse: jsonError(502, 'Bad Gateway', 'Identificador de usuario inválido en el proveedor de identidad.') };
  }

  const resolvedEmail =
    [typeof gatewayData.user === 'string' ? gatewayData.user : undefined, userObj.email, jwtPayload.email, fallbackEmail].find(
      (e): e is string => typeof e === 'string' && e.includes('@')
    ) || fallbackEmail;

  const fullName = (
    [userObj.fullName, userObj.full_name, userObj.name, jwtPayload.name, resolvedEmail.split('@')[0].toUpperCase()].find(
      (n): n is string => typeof n === 'string' && n.trim().length > 0
    ) || 'USUARIO'
  ).trim();

  const rawRole = String(userObj.role || userObj.systemRole || gatewayData.role || jwtPayload.role || '').toLowerCase();
  return {
    identity: { token, userId, email: resolvedEmail, fullName, isGatewayAdmin: rawRole === 'admin' || rawRole === 'superadmin' },
  };
}

function buildGatewayProxyHeaders(identity: GatewayIdentity): Record<string, string> {
  return {
    'Content-Type': 'application/json',
    'X-Client-Id': getGatewayClientId(),
    Authorization: `Bearer ${identity.token}`,
  };
}

async function resolveDomainProfile(
  identity: GatewayIdentity,
  req: NextRequest
): Promise<{ profile?: IUserProfile; errorResponse?: NextResponse }> {
  const headers = buildGatewayProxyHeaders(identity);
  try {
    const syncRes = await fetch(getReservasGatewayUrl('/api/v1/users/sync'), {
      method: 'POST',
      headers,
      body: JSON.stringify({ email: identity.email, fullName: identity.fullName }),
      cache: 'no-store',
    });
    if (syncRes.status === 403) return revokeAndFail(identity.token, 403, 'Forbidden', INACTIVE_ACCOUNT_MSG, req);
    if (!syncRes.ok) {
      console.error(`[Login] Fallo en POST /users/sync (${syncRes.status}):`, await syncRes.text());
      return revokeAndFail(identity.token, 502, 'Bad Gateway', 'Error al sincronizar tu perfil en el servidor. Intente nuevamente.', req);
    }

    const meRes = await fetch(getReservasGatewayUrl('/api/v1/users/me'), {
      headers,
      cache: 'no-store',
    });
    if (meRes.status === 403) return revokeAndFail(identity.token, 403, 'Forbidden', INACTIVE_ACCOUNT_MSG, req);
    if (!meRes.ok) {
      console.error(`[Login] Fallo en GET /users/me (${meRes.status}):`, await meRes.text());
      return revokeAndFail(identity.token, 502, 'Bad Gateway', 'No fue posible recuperar el rol y permisos de tu cuenta. Intente nuevamente.', req);
    }

    const profile = (await meRes.json()) as IUserProfile;
    const isOrphanStaff =
      profile.systemRole === SystemRoleEnum.STAFF && (!profile.staffAssignments || profile.staffAssignments.length === 0);
    if (profile.isActive === false || isOrphanStaff) {
      return revokeAndFail(identity.token, 403, 'Forbidden', INACTIVE_ACCOUNT_MSG, req);
    }

    return { profile };
  } catch (err) {
    console.error('[Login] Backend NestJS inaccesible:', (err as Error).message);
    return revokeAndFail(
      identity.token,
      503,
      'Service Unavailable',
      'El servidor principal de ReservasManager no está disponible. Intente en unos instantes.',
      req
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const validation = loginSchema.safeParse(await req.json());
    if (!validation.success) {
      return jsonError(400, 'Bad Request', validation.error.errors[0]?.message || 'Datos de inicio de sesión inválidos.');
    }

    const { email, password } = validation.data;
    const authResult = await authenticateWithGateway(email, password, req);
    if (authResult.errorResponse || !authResult.data) return authResult.errorResponse!;

    const identityResult = extractGatewayIdentity(authResult.data, email);
    if (identityResult.errorResponse || !identityResult.identity) return identityResult.errorResponse!;

    const profileResult = await resolveDomainProfile(identityResult.identity, req);
    if (profileResult.errorResponse || !profileResult.profile) return profileResult.errorResponse!;

    const cookieStore = cookies();
    const isProd = process.env.NODE_ENV === 'production';
    const baseCookieOpts = { secure: isProd, sameSite: 'lax' as const, path: '/', maxAge: SESSION_MAX_AGE };

    cookieStore.set('session_token', identityResult.identity.token, { ...baseCookieOpts, httpOnly: true });
    cookieStore.set('user_profile', JSON.stringify(profileResult.profile), { ...baseCookieOpts, httpOnly: false });

    return NextResponse.json({ success: true, user: profileResult.profile, gatewayConnected: true });
  } catch (error) {
    console.error('[POST /api/auth/login] Excepción no controlada:', (error as Error).message);
    return jsonError(500, 'Internal Server Error', 'Ocurrió un error interno al procesar el inicio de sesión.');
  }
}
