import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { getToken } from 'next-auth/jwt';
import { isAdminIdentity } from './lib/config/admin';

const KEY_AUTH_ADMIN_ROUTES = new Set([
  '/api/admin/daily-data',
  '/api/admin/circulars',
  '/api/admin/news',
  '/api/admin/feed',
  '/api/admin/daily-10',
  '/api/admin/question-bank',
  '/api/admin/notes',
  '/api/admin/exam-tricks',
  '/api/admin/leads',
  '/api/admin/health',
  '/api/admin/openapi',
  '/api/admin/users',
  '/api/admin/overview',
  '/api/admin/feedback',
  '/api/admin/notifications',
  '/api/admin/newsletter',
  '/api/admin/analytics',
  '/api/admin/audit',
  '/api/admin/settings',
  '/api/admin/language',
  '/api/admin/words',
  '/api/admin/inbox',
]);

const PROTECTED_PREFIXES = [
  '/dashboard',
  '/high-frequency-333',
  '/translation',
  '/profile',
];

async function getAdminIdentity(request: NextRequest) {
  // Behind nginx the internal URL may be http while the browser is on https;
  // the forwarded proto decides which session cookie name the browser sent.
  const proto = (
    request.headers.get('x-forwarded-proto') ||
    request.nextUrl.protocol ||
    'http'
  ).replace(/:$/, '');
  const isSecure = proto === 'https';
  const cookieName = isSecure ? '__Secure-authjs.session-token' : 'authjs.session-token';

  try {
    const token = await getToken({
      req: request,
      secret: process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET,
      cookieName,
      salt: cookieName,
      secureCookie: isSecure,
    });
    if (!token) return null;

    const email = String(token.email || '').toLowerCase().trim();
    const role = String((token as any).role || '').toUpperCase();

    return isAdminIdentity(email, role) ? { email } : null;
  } catch {
    return null;
  }
}

function requestOrigin(request: NextRequest) {
  const host =
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    request.nextUrl.host;
  const proto =
    request.headers.get('x-forwarded-proto') ||
    request.nextUrl.protocol.replace(/:$/, '') ||
    'http';
  return `${proto}://${host}`;
}

const SPAM_QUERY_KEYS = ['p', 'u', 'n', 'l', 'k', 'a', 'g', 'x'];

function goneResponse() {
  return new NextResponse('Gone', {
    status: 410,
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'X-Robots-Tag': 'noindex',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}

function isLegacyGonePath(pathname: string): boolean {
  const exactOrPrefix = [
    '/shop',
    '/product',
    '/product-category',
    '/category',
    '/2021',
    '/cgi-sys',
    '/home-2',
    '/author',
  ];
  if (exactOrPrefix.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return true;
  }
  return pathname.startsWith('/wp-');
}

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  // 0. Return 410 Gone for legacy WordPress/spam query params on / and legacy WP paths.
  if (pathname === '/') {
    for (const key of SPAM_QUERY_KEYS) {
      const val = searchParams.get(key);
      if (val !== null && /^\d+$/.test(val)) {
        return goneResponse();
      }
    }
    return NextResponse.next();
  }

  if (isLegacyGonePath(pathname)) {
    return goneResponse();
  }

  // 1. API CORS handling
  if (pathname.startsWith('/api')) {
    if (request.method === 'OPTIONS') {
      const response = new NextResponse(null, { status: 200 });
      response.headers.set('Access-Control-Allow-Origin', '*');
      response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
      response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, x-owlprep-key, x-owlprep-actor, idempotency-key');
      response.headers.set('Access-Control-Allow-Max-Age', '86400');
      return response;
    }

    // Admin APIs require an authenticated admin session, except the explicit
    // key-auth routes whose handlers validate x-owlprep-key themselves.
    // Merely sending an x-owlprep-key header must NOT bypass the session check
    // for other admin routes: several of them have no handler-level guard.
    if (
      pathname.startsWith('/api/admin') &&
      pathname !== '/api/admin/auth' &&
      !KEY_AUTH_ADMIN_ROUTES.has(pathname)
    ) {
      const admin = await getAdminIdentity(request);
      if (!admin) {
        return NextResponse.json({ error: 'অ্যাডমিন অনুমতি নেই' }, { status: 403 });
      }
    }

    const response = NextResponse.next();
    response.headers.set('Access-Control-Allow-Origin', '*');
    response.headers.set('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS, PATCH');
    response.headers.set('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, x-owlprep-key, x-owlprep-actor, idempotency-key');
    return response;
  }

  // 2. Admin UI
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const admin = await getAdminIdentity(request);
    if (!admin) {
      const loginUrl = new URL('/login', requestOrigin(request));
      loginUrl.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }
    return NextResponse.next();
  }

  // 3. Student Route Protection
  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (isProtected) {
    const sessionToken =
      request.cookies.get('authjs.session-token') ||
      request.cookies.get('__Secure-authjs.session-token') ||
      request.cookies.get('next-auth.session-token') ||
      request.cookies.get('__Secure-next-auth.session-token');

    if (!sessionToken) {
      const loginUrl = new URL('/login', requestOrigin(request));
      loginUrl.searchParams.set('callbackUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    '/',
    '/shop',
    '/shop/:path*',
    '/product',
    '/product/:path*',
    '/product-category',
    '/product-category/:path*',
    '/category',
    '/category/:path*',
    '/2021/:path*',
    '/wp-:slug(.*)',
    '/cgi-sys',
    '/cgi-sys/:path*',
    '/home-2',
    '/home-2/:path*',
    '/author',
    '/author/:path*',
    '/api/:path*',
    '/admin/:path*',
    '/admin',
    '/dashboard/:path*',
    '/dashboard',
    '/high-frequency-333/:path*',
    '/high-frequency-333',
    '/translation/:path*',
    '/translation',
    '/profile/:path*',
    '/profile',
  ],
};
