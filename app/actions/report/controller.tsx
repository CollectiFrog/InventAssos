import { getCsrfToken } from 'remix/middleware/csrf'
import { redirect } from 'remix/response/redirect'
import { createController } from 'remix/router'

import { clientAddressOf } from '../../client-address.ts'
import { logAction } from '../../data/audit-log.ts'
import { createReport } from '../../data/reports.ts'
import { hitReport } from '../../rate-limits.ts'
import { routes } from '../../routes.ts'
import { formValue, parseForm } from '../../validation.ts'
import { tooManyRequests } from '../guards.tsx'
import { viewerOf } from '../viewer.ts'
import { notifyStaffOfReport } from './notify.ts'
import { PublicReportPage } from './report-pages.tsx'
import { publicReportSchema } from './schema.ts'

/** The public report form (US-1.0.8): open to everyone, signed in or not; counted per client. */
export default createController(routes.report, {
  actions: {
    index(context) {
      const notice = context.session.get('notice')
      return context.render(
        <PublicReportPage
          viewer={viewerOf(context)}
          csrfToken={getCsrfToken(context)}
          values={{}}
          errors={{}}
          // The layout shows it to signed-in people; a visitor has no shell.
          notice={context.currentUser === null && typeof notice === 'string' ? notice : undefined}
        />,
      )
    },

    async action(context) {
      const { db, formData, settings, session } = context
      const parsed = parseForm(publicReportSchema, formData)
      if (!parsed.ok) {
        const values = Object.fromEntries(
          ['page', 'reason', 'note', 'contact'].map((name) => [name, formValue(formData, name)]),
        )
        return context.render(
          <PublicReportPage
            viewer={viewerOf(context)}
            csrfToken={getCsrfToken(context)}
            values={values}
            errors={parsed.errors}
          />,
          { status: 400 },
        )
      }
      const limit = await hitReport(db, settings, `client:${clientAddressOf(context.request)}`)
      if (!limit.allowed) return tooManyRequests(context, limit.retryAfterSeconds)

      const { page, reason, note, contact } = parsed.value
      await db.transaction(async (tx) => {
        const id = await createReport(tx, {
          itemId: null,
          target: 'other',
          reason,
          note,
          page,
          contact,
          reportedBy: null,
        })
        await logAction(tx, {
          actorId: null,
          action: 'report.created',
          entity: 'report',
          entityId: id,
          payload: { target: 'other', reason },
        })
      })
      notifyStaffOfReport(context)
      session.flash('notice', 'Merci : votre signalement est envoyé aux modérateurs.')
      return redirect(routes.report.index.href(), 303)
    },
  },
})
