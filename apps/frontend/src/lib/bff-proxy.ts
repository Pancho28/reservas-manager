import { NextResponse } from 'next/server';

export async function forwardJsonRequest(
  targetUrl: string,
  options: {
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
    headers: Record<string, string>;
    body?: string;
    fallbackMessage: string;
  }
): Promise<NextResponse> {
  try {
    const response = await fetch(targetUrl, {
      method: options.method,
      headers: options.headers,
      body: options.body,
      cache: 'no-store',
    });

    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (!response.ok) {
      return NextResponse.json(
        {
          statusCode: response.status,
          code: typeof data.code === 'string' ? data.code : undefined,
          message:
            (typeof data.message === 'string' && data.message.trim()) ||
            options.fallbackMessage,
        },
        { status: response.status }
      );
    }

    return NextResponse.json(data, { status: response.status });
  } catch (error) {
    const err = error as Error;
    return NextResponse.json(
      { statusCode: 500, message: err.message || options.fallbackMessage },
      { status: 500 }
    );
  }
}
