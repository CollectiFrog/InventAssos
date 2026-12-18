import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { logAction } from '../../data/audit-log.ts'
import { collectPersonalData } from '../../data/personal-data.ts'
import { findUserById, setUserStatus } from '../../data/users.ts'
import { newAccountRequestMail } from '../../mail/messages.ts'
import { canEditOwnProfile } from '../../permissions.ts'
import { hitExport, hitUserRequest, notifyAdmins } from '../../rate-limits.ts'
import { routes } from '../../routes.ts'
import { forbidden, requireUser, tooManyRequests } from '../guards.tsx'
import { viewerOf } from '../viewer.ts'
import { AccountDeletedPage } from './deletion/deletion-page.tsx'
import { StatusPage } from './status-page.tsx'

export default createController(routes.account, {
  actions: {
    // US-1.0.4: a copy of the person's data, as a JSON file; a POST, since it writes to the log.
    async data(context) {
      const actor = requireUser(context)
      if (actor instanceof Response) return actor
      if (!canEditOwnProfile(actor)) return forbidden(context)
      const limit = await hitExport(context.db, context.settings, actor.id)
      if (!limit.allowed) return tooManyRequests(context, limit.retryAfterSeconds)
      const data = await collectPersonalData(context.db, actor.id)
      await logAction(context.db, {
        actorId: actor.id,
        action: 'account.data_exported',
        entity: 'user',
        entityId: actor.id,
      })
      return new Response(JSON.stringify(data, null, 2), {
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Content-Disposition': 'attachment; filename="mes-donnees-assomatos.json"',
          'Cache-Control': 'no-store',
        },
      })
    },

    // After a deletion: the session is gone, the page says what happened (US-1.0.5).
    deleted(context) {
      return context.render(<AccountDeletedPage viewer={viewerOf(context)} />)
    },

    async status(context) {
      const current = context.currentUser
      if (current === null) return redirect(routes.signIn.form.index.href(), 303)
      if (current.status === 'active') return redirect(routes.home.href(), 303)

      const user = await findUserById(context.db, current.id)
      return context.render(
        <StatusPage
          viewer={viewerOf(context)}
          status={current.status === 'rejected' ? 'rejected' : 'pending'}
          rejectionReason={user?.rejection_reason ?? null}
          csrfToken={getCsrfToken(context)}
        />,
      )
    },

    // A rejected person may apply again (open point US-0.2.4, proposal "yes").
    async reapply(context) {
      const current = context.currentUser
      if (current === null) return redirect(routes.signIn.form.index.href(), 303)
      if (current.status !== 'rejected') return redirect(routes.account.status.href(), 303)

      const { db, mailer, settings } = context
      const limit = await hitUserRequest(db, settings, current.id)
      if (!limit.allowed) return tooManyRequests(context, limit.retryAfterSeconds)

      await setUserStatus(db, current.id, 'pending')
      const reviewUrl = settings.appUrl + routes.admin.index.href()
      await notifyAdmins(db, mailer, settings, 'account', (admins) =>
        newAccountRequestMail(admins, reviewUrl),
      )
      return redirect(routes.account.status.href(), 303)
    },
  },
})
