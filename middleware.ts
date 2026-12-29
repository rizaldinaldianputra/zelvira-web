import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

function isJwtExpiredOrInvalid(token: string): boolean {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return true;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    if (typeof payload?.exp === 'number' && payload.exp * 1000 <= Date.now()) {
      return true;
    }
    return false;
  } catch {
    return true;
  }
}

function clearAuthCookies(res: NextResponse) {
  res.cookies.delete('zelixa_token');
  res.cookies.delete('zelixa_role');
  return res;
}

export function middleware(request: NextRequest) {
  const rawToken = request.cookies.get('zelixa_token')?.value;
  const isInvalid = !!rawToken && (rawToken === 'undefined' || rawToken === 'null' || isJwtExpiredOrInvalid(rawToken));
  const token = rawToken && !isInvalid ? rawToken : undefined;
  const { pathname } = request.nextUrl;

  // Define system/public resource paths
  if (
    pathname.startsWith('/api') || 
    pathname.startsWith('/_next') || 
    pathname.includes('.') ||
    pathname.includes('webpack-hmr')
  ) {
    return NextResponse.next();
  }

  const isAuthPath = pathname.startsWith('/login') || pathname.startsWith('/register');
  const isAdminPath = pathname.startsWith('/admin');
  
  // If user navigates to /admin on web portal, redirect to Admin app or home
  if (isAdminPath) {
    const adminUrl = process.env.NEXT_PUBLIC_ADMIN_URL || 'http://localhost:3001/admin';
    return NextResponse.redirect(new URL(adminUrl));
  }

  // Define storefront protected routes (transaksi dan akun pribadi yang wajib login)
  const isProtectedPath = 
    pathname.startsWith('/checkout') || 
    pathname.startsWith('/orders') || 
    pathname.startsWith('/profile') || 
    pathname.startsWith('/addresses') || 
    pathname.startsWith('/payment') ||
    pathname.startsWith('/vouchers');

  // Handle Storefront Protected Routes
  if (isProtectedPath && !token) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    const res = NextResponse.redirect(loginUrl);
    return isInvalid ? clearAuthCookies(res) : res;
  }

  // Handle Auth Path Protection (Logged in users with VALID token shouldn't see login/register)
  if (isAuthPath && token) {
    return NextResponse.redirect(new URL('/', request.url));
  }

  // If token cookie was expired/invalid on any other route (including /login), clear it
  if (isInvalid) {
    return clearAuthCookies(NextResponse.next());
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    /*
     * Match all request paths except for the ones starting with:
     * - api (API routes)
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     */
    '/((?!api|_next/static|_next/image|favicon.ico).*)',
  ],
};
