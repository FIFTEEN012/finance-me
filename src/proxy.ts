import { NextResponse, type NextRequest } from 'next/server'
import { getSessionCookie } from 'better-auth/cookies'
import { gateFor, loginUrlFor, HOME_PATH } from '@/lib/signInGate'

/**
 * Nothing in the app works before signing in. This is the optimistic check
 * (a session cookie is present); API routes verify the session themselves.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl
  const action = gateFor(pathname, getSessionCookie(request) !== null)

  switch (action) {
    case 'allow':
      return NextResponse.next()
    case 'unauthorized':
      return NextResponse.json({ error: 'ต้องเข้าสู่ระบบก่อน' }, { status: 401 })
    case 'to-home':
      return NextResponse.redirect(new URL(HOME_PATH, request.url))
    case 'to-login':
      return NextResponse.redirect(new URL(loginUrlFor(pathname + search), request.url))
  }
}

export const config = {
  // Everything except Next's own files and the static files in /public.
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|icon|apple-icon|manifest.json|sw.js|icons/|exercises/|data/|.*\\.(?:svg|png|jpg|jpeg|webp|gif|ico|json|js|txt)$).*)',
  ],
}
