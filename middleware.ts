import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';

export function middleware(request: NextRequest) {
  const response = NextResponse.next();

  response.headers.set('X-Content-Type-Options', 'nosniff');
  response.headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  response.headers.set(
    'Permissions-Policy',
    'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  );

  // Strict CSP with frame-ancestors 'none' only in standalone production deployments
  // when SITE_URL is set, so development and AI Studio preview iframes can load.
  const hasSiteUrl = Boolean(process.env.SITE_URL);
  const isAiStudioPreview =
    process.env.NODE_ENV !== 'production' ||
    /https:\/\/ais-(dev|pre)-/.test(process.env.APP_URL ?? '');
  const cspParts = [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline' 'unsafe-eval'",
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https://avatars.githubusercontent.com https://lh3.googleusercontent.com",
    "font-src 'self' data:",
    "connect-src 'self' ws: wss:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ];
  if (hasSiteUrl && !isAiStudioPreview) {
    cspParts.push("frame-ancestors 'none'");
  }
  response.headers.set('Content-Security-Policy', cspParts.join('; '));

  if (process.env.NODE_ENV === 'production' && request.nextUrl.protocol === 'https:') {
    response.headers.set(
      'Strict-Transport-Security',
      'max-age=63072000; includeSubDomains; preload',
    );
  }

  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|icon.svg|assets/).*)'],
};
