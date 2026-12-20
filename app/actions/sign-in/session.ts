// Starting a signed-in session, shared by the e-mailed link, the password and a new password.

import { recordSignIn, type SignInMethod } from '../../data/sign-ins.ts'
import { sessionUserKey } from '../../middleware/current-user.ts'
import type { AppContext } from '../../middleware/index.ts'

/**
 * Signs `userId` in on this client. Nothing from before survives: new ID (old row deleted) against
 * session fixation, and a new CSRF token at the next form, so a planted token is useless. The
 * sign-in is logged, and moves the account's last activity (US-1.0.7).
 */
export async function startSession(
  context: AppContext,
  userId: string,
  method: SignInMethod,
): Promise<void> {
  const { session } = context
  for (const key of Object.keys(session.data[0])) session.unset(key)
  session.regenerateId(true)
  session.set(sessionUserKey, userId)
  await recordSignIn(context.db, userId, method)
}
