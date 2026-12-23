import { getCsrfToken } from 'remix/middleware/csrf'

import type { AppContext } from '../middleware/index.ts'
import { isActiveAdmin, isActiveStaff } from '../permissions.ts'
import { themeFromCookieHeader } from '../theme.ts'
import type { Viewer } from '../ui/layout.tsx'

/** A flashed message of the session, when it is one. */
function flashed(context: AppContext, key: 'notice' | 'refusal'): string | undefined {
  const message = context.session.get(key)
  return typeof message === 'string' ? message : undefined
}

/** Shell data for the current request. Visitors get null, so no session is created for them. */
export function viewerOf(context: AppContext): Viewer {
  const user = context.currentUser
  if (user === null) return null
  return {
    name: user.name,
    isAdmin: isActiveAdmin(user),
    isStaff: isActiveStaff(user),
    isActive: user.status === 'active',
    csrfToken: getCsrfToken(context),
    queue: isActiveStaff(user) ? user.queue : undefined,
    collectifs: user.collectifs.map(({ name, slug }) => ({ name, slug })),
    notice: flashed(context, 'notice'),
    refusal: flashed(context, 'refusal'),
    theme: themeFromCookieHeader(context.request.headers.get('Cookie')),
  }
}
