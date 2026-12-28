import { HEADERS } from '@/shared/constant/api.constant';
import { getToken } from 'next-auth/jwt';
import { NextRequest, NextResponse } from 'next/server';

const SESSION_COOKIE =
  process.env.NEXT_AUTH_SESSION_COOKIE_NAME || 'dr-omar-clinic.session-token';

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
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
    const { id } = await params;
    const apiUrl = process.env.API_URL || 'http://localhost:4020/api/v1';

    const res = await fetch(
      `${apiUrl}/clinical-terms/custom-fields/${encodeURIComponent(id)}`,
      {
        method: 'DELETE',
        headers: {
          ...HEADERS.JsonBody,
          ...HEADERS.authorize(token.accessToken),
        },
      }
    );

    const data = await res.json();
    return NextResponse.json(data, { status: res.status });
  } catch (error: any) {
    return NextResponse.json(
      { message: error?.message || 'Failed to delete custom field', status: false },
      { status: 500 }
    );
  }
}
