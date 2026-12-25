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
  '/api/admin/live-mocks',
  '/api/admin/editorial-quiz',
  '/api/admin/weekly-written',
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

const CANONICAL_HOST = 'growwithowl.com';
const WWW_HOST = 'www.growwithowl.com';

// Auth/private pages. They carry noindex,nofollow metadata in their layouts
// and get an X-Robots-Tag header here (also on login-redirect responses, so
// unauthenticated crawlers still see noindex). Deliberately absent from
// robots.txt disallow: crawlers must be able to fetch these URLs.
const PRIVATE_PREFIXES = [
  '/admin',
  '/dashboard',
  '/profile',
  '/translation',
  '/high-frequency-333',
  '/notebook',
  '/mistakes',
  '/my-words',
  '/panic-sheet',
  '/planner',
  '/login',
  '/auth',
  '/notifications',
  '/unsubscribe',
  '/english/idioms/history',
  '/bank-ad-60/routine',
  '/bank-ad-60/mocks',
  '/bank-ad-60/mistakes',
  '/bank-ad-60/resources',
  '/tests/',
];

function isPrivatePath(pathname: string): boolean {
  if (
    PRIVATE_PREFIXES.some((p) =>
      p.endsWith('/') ? pathname.startsWith(p) : pathname === p || pathname.startsWith(`${p}/`),
    )
  ) {
    return true;
  }
  // Focus-writing studio drafts are per-user; catalog + stat-vault stay public.
  if (
    pathname.startsWith('/focus-writing/') &&
    pathname !== '/focus-writing/stat-vault' &&
    pathname !== '/focus-writing/weekly'
  ) {
    return true;
  }
  return false;
}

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

// Apex is canonical: www -> apex with a 301 before any other handling.
// Behind nginx the original host arrives via x-forwarded-host.
function canonicalHostRedirect(request: NextRequest): NextResponse | null {
  const host = (
    request.headers.get('x-forwarded-host') ||
    request.headers.get('host') ||
    request.nextUrl.host
  )
    .split(':')[0]
    .toLowerCase();
  if (host !== WWW_HOST) return null;
  const url = new URL(
    `${request.nextUrl.pathname}${request.nextUrl.search}`,
    `https://${CANONICAL_HOST}`,
  );
  return NextResponse.redirect(url, 301);
}

export async function proxy(request: NextRequest) {
  const { pathname, searchParams } = request.nextUrl;

  const hostRedirect = canonicalHostRedirect(request);
  if (hostRedirect) return hostRedirect;

  const isPrivate = isPrivatePath(pathname);
  const withRobots = (res: NextResponse) => {
    if (isPrivate) res.headers.set('X-Robots-Tag', 'noindex, nofollow');
    return res;
  };

  // 0. Return 410 Gone for legacy WordPress/spam query params on / and legacy WP paths.
  if (pathname === '/') {
    for (const key of SPAM_QUERY_KEYS) {
      const val = searchParams.get(key);
      if (val !== null && /^\d+$/.test(val)) {
        return goneResponse();
      }
    }
    return withRobots(NextResponse.next());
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
      return withRobots(response);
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
    return withRobots(response);
  }

  // 2. Admin UI
  if (pathname === '/admin' || pathname.startsWith('/admin/')) {
    const admin = await getAdminIdentity(request);
    if (!admin) {
      const loginUrl = new URL('/login', requestOrigin(request));
      loginUrl.searchParams.set('callbackUrl', pathname);
      return withRobots(NextResponse.redirect(loginUrl));
    }
    return withRobots(NextResponse.next());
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
      return withRobots(NextResponse.redirect(loginUrl));
    }
  }

  return withRobots(NextResponse.next());
}

export const config = {
  // Run on all page/API routes (host canonicalization + noindex headers must
  // apply everywhere); skip Next internals and static asset files.
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp|avif|ico|css|js|map|woff|woff2|ttf)$).*)',
  ],
};
