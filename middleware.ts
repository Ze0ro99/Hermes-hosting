import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
import { isProtectedPathname } from '@/lib/supabase/protected-paths.mjs';
import { resolveSupabaseConnectOrigin } from '@/lib/supabase/trusted-origin.mjs';

function applySecurityHeaders(
  response: NextResponse,
  csp: string,
  isPrivateRoute = false,
) {
  response.headers.set('Content-Security-Policy', csp);
  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (isPrivateRoute) {
    response.headers.set('Cache-Control', 'private, no-store, max-age=0');
    response.headers.set('Vary', 'Cookie');
  }

  return response;
}

function copyCookies(source: NextResponse, target: NextResponse) {
  source.cookies.getAll().forEach((cookie) => target.cookies.set(cookie));
}

export async function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const supabaseConnectOrigin = resolveSupabaseConnectOrigin(
    process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL,
  );
  const csp = [
    "default-src 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    "form-action 'self'",
    `script-src 'self' 'nonce-${nonce}' https://sdk.minepi.com https://unpkg.com`,
    "style-src 'self' 'unsafe-inline' https://unpkg.com",
    "img-src 'self' data: blob: https:",
    "worker-src 'self' blob:",
    "font-src 'self' data: https://tiles.openfreemap.org",
    `connect-src 'self' https://socialchain.app https://api.minepi.com ${supabaseConnectOrigin} https://tiles.openfreemap.org https://gibs.earthdata.nasa.gov`,
    "frame-ancestors 'self' https://appstudio-u7cm9zhmha0ruwv8.piappengine.com https://*.pinet.com https://*.minepi.com",
    'upgrade-insecure-requests',
  ].join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('Content-Security-Policy', csp);

  let supabaseResponse = NextResponse.next({
    request: { headers: requestHeaders },
  });

  if (isProtectedPathname(request.nextUrl.pathname)) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/auth/login';
    loginUrl.search = '';
    loginUrl.searchParams.set(
      'next',
      request.nextUrl.pathname + request.nextUrl.search,
    );

    const supabaseUrl =
      process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
    const publishableKey =
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !publishableKey) {
      loginUrl.searchParams.set('reason', 'auth_not_configured');
      return applySecurityHeaders(
        NextResponse.redirect(loginUrl),
        csp,
        true,
      );
    }

    try {
      const supabase = createServerClient(supabaseUrl, publishableKey, {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => {
              request.cookies.set(name, value);
            });
            requestHeaders.set('cookie', request.cookies.toString());

            supabaseResponse = NextResponse.next({
              request: { headers: requestHeaders },
            });

            cookiesToSet.forEach(({ name, value, options }) => {
              supabaseResponse.cookies.set(name, value, options);
            });
          },
        },
      });

      const {
        data: { user },
        error,
      } = await supabase.auth.getUser();

      if (error || !user) {
        loginUrl.searchParams.set('reason', 'session_required');
        const redirectResponse = NextResponse.redirect(loginUrl);
        copyCookies(supabaseResponse, redirectResponse);
        return applySecurityHeaders(redirectResponse, csp, true);
      }

      return applySecurityHeaders(supabaseResponse, csp, true);
    } catch {
      loginUrl.searchParams.set('reason', 'auth_unavailable');
      const redirectResponse = NextResponse.redirect(loginUrl);
      copyCookies(supabaseResponse, redirectResponse);
      return applySecurityHeaders(redirectResponse, csp, true);
    }
  }

  return applySecurityHeaders(supabaseResponse, csp);
}

export const config = {
  matcher: [
    '/((?!api|_next/static|_next/image|favicon.ico|pi-app-validation.txt|validation-key.txt).*)',
  ],
};
