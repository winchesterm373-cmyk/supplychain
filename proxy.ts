import { NextResponse, type NextRequest } from 'next/server';
import { SESSION_COOKIE_NAME, verifySessionToken } from './lib/session-token';

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const session = await verifySessionToken(token);

  const isAdminRoute = pathname.startsWith('/admin');
  const isSupplierRoute = pathname.startsWith('/supplier');
  const isLoginRoute = pathname === '/login';

  if (isAdminRoute) {
    if (!session) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    if (session.role !== 'admin') {
      return NextResponse.redirect(new URL('/supplier/dashboard', request.url));
    }
  }

  if (isSupplierRoute) {
    if (!session) {
      return NextResponse.redirect(new URL('/login', request.url));
    }
    if (session.role !== 'supplier') {
      return NextResponse.redirect(new URL('/admin/dashboard', request.url));
    }
  }

  if (isLoginRoute && session) {
    const dest = session.role === 'admin' ? '/admin/dashboard' : '/supplier/dashboard';
    return NextResponse.redirect(new URL(dest, request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/admin/:path*', '/supplier/:path*', '/login'],
};
