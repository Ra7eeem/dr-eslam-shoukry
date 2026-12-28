import { HEADERS } from '@/shared/constant/api.constant';
import { getToken } from 'next-auth/jwt';
import { NextRequest, NextResponse } from 'next/server';

const SESSION_COOKIE =
  process.env.NEXT_AUTH_SESSION_COOKIE_NAME || 'dr-omar-clinic.session-token';

export async function GET(req: NextRequest) {
  const token = await getToken({
    req,
    cookieName: SESSION_COOKIE,
    secret: process.env.NEXTAUTH_SECRET,
  });

  if (!token?.accessToken) {
    return NextResponse.json(
      { message: 'Unauthorized', code: 401, status: false },
      { status: 401 }
    );
  }

  try {
    const apiUrl = process.env.API_URL || 'http://localhost:4020/api/v1';
    const res = await fetch(`${apiUrl}/clinical-terms/custom-fields`, {
      method: 'GET',
      headers: {
        ...HEADERS.JsonBody,
        ...HEADERS.authorize(token.accessToken),
      },
      cache: 'no-store',
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error: any) {
    return NextResponse.json(
      { message: error?.message || 'Failed to fetch custom fields', status: false },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  const token = await getToken({
    req,
    cookieName: SESSION_COOKIE,
    secret: process.env.NEXTAUTH_SECRET,
  });

  if (!token?.accessToken) {
    return NextResponse.json(
      { message: 'Unauthorized', code: 401, status: false },
      { status: 401 }
    );
  }

  try {
    const body = await req.json();
    const apiUrl = process.env.API_URL || 'http://localhost:4020/api/v1';

    const res = await fetch(`${apiUrl}/clinical-terms/custom-fields`, {
      method: 'POST',
      headers: {
        ...HEADERS.JsonBody,
        ...HEADERS.authorize(token.accessToken),
      },
      body: JSON.stringify(body),
    });

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error: any) {
    return NextResponse.json(
      { message: error?.message || 'Failed to save custom field', status: false },
      { status: 500 }
    );
  }
}
