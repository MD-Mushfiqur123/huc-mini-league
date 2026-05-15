import { NextRequest, NextResponse } from 'next/server';

const SESSION_COOKIE = 'huc_admin';

export function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (!pathname.startsWith('/admin') || pathname === '/admin/login') return NextResponse.next();

  const session = req.cookies.get(SESSION_COOKIE)?.value;
  if (session !== 'ok') {
    return NextResponse.redirect(new URL('/admin/login', req.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ['/admin/:path*'] };
