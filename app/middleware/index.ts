import { createCookie } from 'remix/cookie'
import type { Database } from 'remix/data-table'
import { render } from 'remix/middleware/render'
import { session } from 'remix/middleware/session'
import { staticFiles } from 'remix/middleware/static'
import { createMiddleware, type MiddlewareContext } from 'remix/router'
import { type BackgroundTasks, createBackgroundTasks } from '../background.ts'
import { createPostgresSessionStorage, sessionMaxAgeSeconds } from '../data/sessions.ts'
import type { Mailer } from '../mail/mailer.ts'
import type { PhotoStore } from '../photos/store.ts'
import { gateInactiveAccounts } from './account-gate.ts'
import { provideBackground } from './background.ts'
import { checkCsrf } from './csrf.ts'
import { loadCurrentUser } from './current-user.ts'
import { provideDatabase } from './database.ts'
import { boundedFormData, importUpload, photoUpload } from './forms.ts'
import { contentSecurityPolicy, securityHeaders } from './security-headers.ts'
import { type AppSettings, provideMailer, providePhotos, provideSettings } from './services.ts'

/** Services the router needs; tests pass their own. */
export interface AppDependencies {
  db: Database
  mailer: Mailer
  settings: AppSettings
  sessionSecret: string
  /** Work done after the response, e.g. e-mails; `server.ts` waits for it on shutdown. */
  background?: BackgroundTasks
  /** Item photos (ADR 0041); absent or null: photos are off. */
  photos?: PhotoStore | null
}

/** The router middleware chain, in order. Kept apart from the router so its type has no cycle. */
export function appMiddleware(deps: AppDependencies) {
  const appUrl = new URL(deps.settings.appUrl)
  const sessionCookie = createCookie('assomatos_session', {
    secrets: [deps.sessionSecret],
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: sessionMaxAgeSeconds,
    // TLS ends at the ingress, so the request URL says http: trust APP_URL instead.
    secure: appUrl.protocol === 'https:',
  })

  return createMiddleware(
    securityHeaders({ https: appUrl.protocol === 'https:' }),
    contentSecurityPolicy(),
    staticFiles('./public', { index: false }),
    provideDatabase(deps.db),
    provideMailer(deps.mailer),
    provideSettings(deps.settings),
    providePhotos(deps.photos ?? null),
    provideBackground(deps.background ?? createBackgroundTasks()),
    session(sessionCookie, createPostgresSessionStorage(deps.db)),
    loadCurrentUser(deps.db, deps.settings.adminEmails),
    gateInactiveAccounts(),
    // After the account checks, so that only an active user can ever get an upload allowance.
    boundedFormData((context) => importUpload(context) ?? photoUpload(context)),
    // Same reason as `secure`: compare form posts with the public origin, not the pod's URL.
    checkCsrf(appUrl.origin),
    render(),
  )
}

/** Request context seen by every action. */
export type AppContext = MiddlewareContext<ReturnType<typeof appMiddleware>>

declare module 'remix' {
  interface RouterTypes {
    context: AppContext
  }
}
