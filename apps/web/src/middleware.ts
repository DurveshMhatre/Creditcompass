import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';
import { getSafeInternalPath } from './lib/safe-route';

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/health',
  '/recommendations',
  '/actions',
  '/reminders',
  '/notifications',
  '/coach',
  '/admin',
  '/accounts',
  '/profile',
  '/onboarding',
  '/scores',
  '/report',
  '/post-auth',
  '/settings',
  '/security',
  '/mfa',
  '/help',
];
const AUTH_PAGES = ['/sign-in', '/sign-up'];

function isProtectedPath(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isProtected = isProtectedPath(pathname);
  const intended = `${pathname}${request.nextUrl.search}`;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  // Fail closed for protected routes when Supabase auth env is missing; public/auth
  // pages still render so the UI can explain the missing configuration.
  if (!url || !anonKey) {
    if (isProtected) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = '/sign-in';
      redirectUrl.search = '';
      redirectUrl.searchParams.set('next', intended);
      redirectUrl.searchParams.set('error', 'auth_not_configured');
      return NextResponse.redirect(redirectUrl);
    }
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet: Array<{ name: string; value: string; options?: Record<string, unknown> }>) {
        for (const { name, value } of cookiesToSet) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  let hasUser = false;
  try {
    // getClaims verifies the JWT signature/expiry locally when Supabase uses
    // asymmetric signing keys (and falls back to a server check for symmetric
    // keys), avoiding a remote /auth/v1/user round trip on every navigation.
    const result = await supabase.auth.getClaims();
    const claims = result.data?.claims;
    hasUser = !result.error && typeof claims?.sub === 'string' && claims.sub.length > 0;
  } catch {
    // Fail closed on protected pages if auth validation is unavailable; never
    // treat a cached/unverified cookie as an authenticated user.
    if (isProtected) {
      const redirectUrl = request.nextUrl.clone();
      redirectUrl.pathname = '/sign-in';
      redirectUrl.search = '';
      redirectUrl.searchParams.set('next', intended);
      redirectUrl.searchParams.set('error', 'auth_unavailable');
      return NextResponse.redirect(redirectUrl);
    }
    return response;
  }

  const isAuthPage = AUTH_PAGES.includes(pathname);

  if (isProtected && !hasUser) {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/sign-in';
    redirectUrl.search = '';
    redirectUrl.searchParams.set('next', intended);
    return NextResponse.redirect(redirectUrl);
  }

  if (isAuthPage && hasUser) {
    const requestedNext = getSafeInternalPath(request.nextUrl.searchParams.get('next'));
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = '/post-auth';
    redirectUrl.search = '';
    if (requestedNext) {
      redirectUrl.searchParams.set('next', requestedNext);
    }
    return NextResponse.redirect(redirectUrl);
  }

  return response;
}

export const config = {
  matcher: [
    '/dashboard/:path*',
    '/health/:path*',
    '/recommendations/:path*',
    '/actions/:path*',
    '/reminders/:path*',
    '/notifications/:path*',
    '/coach/:path*',
    '/admin/:path*',
    '/accounts/:path*',
    '/profile/:path*',
    '/onboarding/:path*',
    '/scores/:path*',
    '/report/:path*',
    '/post-auth',
    '/settings/:path*',
    '/security/:path*',
    '/mfa',
    '/help/:path*',
    '/settings',
    '/help',
    '/sign-in',
    '/sign-up',
  ],
};
