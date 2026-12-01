/**
 * The app is for signed-in users only: nothing works before signing in.
 * This decides, from the path and whether a session cookie is present, what
 * the proxy does with a request. It is an optimistic check (the cookie is not
 * verified here); every API route still verifies the session itself.
 */

export const LOGIN_PATH = '/login'
export const HOME_PATH = '/dashboard'

export type GateAction = 'allow' | 'to-login' | 'unauthorized' | 'to-home'

/** Paths that work without a session: the login page and sign-in itself. */
function isPublic(pathname: string): boolean {
  return (
    pathname === LOGIN_PATH ||
    pathname.startsWith('/api/auth/') ||
    // Agent ingestion authenticates with its own bearer key.
    pathname.startsWith('/api/agent/')
  )
}

export function gateFor(pathname: string, hasSession: boolean): GateAction {
  if (pathname === LOGIN_PATH) return hasSession ? 'to-home' : 'allow'
  if (hasSession || isPublic(pathname)) return 'allow'
  return pathname.startsWith('/api/') ? 'unauthorized' : 'to-login'
}

/**
 * Where to go after signing in: the page the user asked for, only if it is a
 * path inside this app (never another site), otherwise the dashboard.
 */
export function afterSignIn(next: string | null | undefined): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.startsWith('/\\')) return HOME_PATH
  if (next === LOGIN_PATH || next.startsWith(`${LOGIN_PATH}?`) || next.startsWith('/api/')) return HOME_PATH
  return next
}

/** The login URL that brings the user back to `path` afterwards. */
export function loginUrlFor(path: string): string {
  const next = afterSignIn(path)
  return next === HOME_PATH ? LOGIN_PATH : `${LOGIN_PATH}?next=${encodeURIComponent(next)}`
}
