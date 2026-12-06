import { NextRequest, NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { registerCustomerPayloadSchema, SystemRoleEnum } from '@reservas/shared';
import { extractDuplicateEmailResponse } from '@/lib/api-error';
import {
  getGatewayBaseUrl,
  getGatewayClientId,
  getPublicApiHeaders,
  getReservasGatewayUrl,
} from '@/lib/context-headers';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const validation = registerCustomerPayloadSchema.safeParse(body);

    if (!validation.success) {
      return NextResponse.json(
        {
          statusCode: 400,
          error: 'Bad Request',
          message: validation.error.errors[0]?.message || 'Datos de registro inválidos',
        },
        { status: 400 }
      );
    }

    const { fullName, email, phone, password } = validation.data;

    // 1. Llamar al backend de ReservasManager a través del API Gateway para auto-registro
    const backendRes = await fetch(getReservasGatewayUrl('/api/v1/auth/register'), {
      method: 'POST',
      headers: getPublicApiHeaders(req),
      body: JSON.stringify({ fullName, email, phone, password }),
    });

    const backendData = (await backendRes.json().catch(() => ({}))) as Record<string, unknown>;

    if (!backendRes.ok) {
      console.error('[POST /api/auth/register] Backend devolvió error:', backendData);
      const duplicatePayload = extractDuplicateEmailResponse(backendRes.status, backendData);
      if (duplicatePayload) {
        return NextResponse.json(duplicatePayload, { status: 409 });
      }

      const friendlyMessage =
        backendRes.status === 400 && typeof backendData.message === 'string'
          ? backendData.message
          : 'No se pudo crear la cuenta de comensal. Intente nuevamente más tarde.';

      return NextResponse.json(
        {
          statusCode: backendRes.status,
          ...(typeof backendData.code === 'string' ? { code: backendData.code } : {}),
          error: (backendData.error as string) || 'Registration Error',
          message: friendlyMessage,
        },
        { status: backendRes.status }
      );
    }

    // 2. Iniciar sesión automáticamente en el Gateway para generar cookie de sesión
    let token: string | null = null;

    try {
      const clientId = getGatewayClientId();
      const loginRes = await fetch(`${getGatewayBaseUrl()}/auth/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Client-Id': clientId,
        },
        body: JSON.stringify({
          email,
          password,
          client_id: clientId,
        }),
      });

      if (loginRes.ok) {
        const loginData = (await loginRes.json().catch(() => ({}))) as Record<string, unknown>;
        token =
          (loginData.token as string) ||
          (loginData.access_token as string) ||
          (loginData.accessToken as string) ||
          null;
      }
    } catch {
      // Si la llamada directa de login falla, el usuario aún puede iniciar sesión manualmente en /login
    }

    const userProfile = {
      id: backendData.id,
      email: backendData.email,
      fullName: backendData.fullName,
      phone: phone || null,
      systemRole: SystemRoleEnum.CUSTOMER,
      staffAssignments: [],
    };

    const cookieStore = cookies();

    if (token) {
      cookieStore.set('session_token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
      });
    }

    cookieStore.set('user_profile', JSON.stringify(userProfile), {
      httpOnly: false,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });

    return NextResponse.json({
      success: true,
      user: userProfile,
      claimedReservationsCount: backendData.claimedReservationsCount || 0,
      sessionCreated: !!token,
    });
  } catch (error) {
    const err = error as Error;
    return NextResponse.json(
      {
        statusCode: 500,
        error: 'Internal Server Error',
        message: err.message || 'Error inesperado al registrar el usuario',
      },
      { status: 500 }
    );
  }
}
