import { redirect } from 'remix/response/redirect'
import type { Middleware } from 'remix/router'

import { routes } from '../routes.ts'
import { CurrentUserKey } from './current-user.ts'

// Paths a signed-in but not yet active user may reach (permissions.md): the status page, sign-out,
// and what a visitor sees: the legal texts and the public report form (US-1.0.1, US-1.0.8).
const openPaths = new Set([
  routes.account.status.href(),
  routes.legal.href(),
  routes.privacy.href(),
  routes.terms.href(),
  routes.report.index.href(),
  routes.account.reapply.href(),
  routes.signOut.href(),
  routes.health.live.href(),
  routes.health.ready.href(),
])
// Signing in again, and choosing a password, must keep working (ADR 0029).
const openPrefixes = [routes.signIn.form.index.href(), routes.password.request.index.href()]

/** Sends pending and rejected users to their status page from anywhere else (US-0.2.3). */
export function gateInactiveAccounts(): Middleware {
  return (context, next) => {
    const user = context.get(CurrentUserKey)
    if (user == null || user.status === 'active') return next()

    const path = context.url.pathname
    const underOpenPrefix = openPrefixes.some((p) => path === p || path.startsWith(`${p}/`))
    if (openPaths.has(path) || underOpenPrefix) {
      return next()
    }
    return redirect(routes.account.status.href(), 303)
  }
}
